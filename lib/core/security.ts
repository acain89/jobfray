import {emailBinding} from "./email-recipient";
import {emailRetirementKey,releaseDeletedEmail,registrationAddress} from "./account-email";
import { emptyOnboarding } from "../domain/onboarding";
import { newPasswordError } from "../domain/password";
import { validEntryContext } from "../marketing";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash, randomUUID } from "node:crypto";
import type { Repository, Transaction } from "./repository";
import type { Scope, Token, Outbox } from "./model";
import { AppError, email, string } from "./validation";
export const secret = () => randomBytes(32).toString("base64url");
export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
let hashing = 0;
const hashingQueue: (() => void)[] = [];
export const PASSWORD_PROFILE = "scrypt-v2-32768-8-3";
async function scrypt(password: string, salt: string, p = 3): Promise<Buffer> {
    if (hashing >= 2) {
        if (hashingQueue.length >= 8)
            throw new AppError("Authentication is busy. Please retry shortly.", 429);
        await new Promise<void>(resolve => hashingQueue.push(resolve));
    }
    else
        hashing++;
    try {
        return await new Promise<Buffer>((resolve, reject) => scryptCallback(password, salt, 64, { N: 32768, r: 8, p, maxmem: 64 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolve(key)));
    }
    finally {
        const next = hashingQueue.shift();
        if (next)
            next();
        else
            hashing--;
    }
}
export async function passwordHash(value: unknown): Promise<string> {
    const problem = newPasswordError(value);
    if (problem || typeof value !== "string") throw new AppError(problem ?? "Invalid password");
    return encodePassword(value);
}
async function encodePassword(password:string){
    const salt = secret();
    return `${PASSWORD_PROFILE}:${salt}:${(await scrypt(password, salt)).toString("hex")}`;
}
export async function verifyPassword(value: string, encoded: string): Promise<boolean> {
    const [version, salt, key, extra] = encoded.split(":");
    if (extra !== undefined || !["scrypt-32768", PASSWORD_PROFILE].includes(version ?? "") || !salt || !/^[A-Za-z0-9_-]{1,100}$/.test(salt) || !key || !/^[a-f0-9]{128}$/.test(key) || value.length > 128)
        return false;
    const actual = await scrypt(value, salt, version === "scrypt-32768" ? 1 : 3), expected = Buffer.from(key, "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export async function audit(tx: Transaction, businessId: string | null, action: string, actor: string, now: Date, requestId: string | null = null, quoteId?:string) {
    await tx.put("audits", { id: randomUUID(), businessId, requestId, action, actor, at: now.toISOString(),...(quoteId?{quoteId}:{}) });
}
export async function enqueue(tx: Transaction, mail: Omit<Outbox, "id" | "state" | "attempts" | "availableAt" | "leaseUntil" | "leaseToken">, now: Date) {
    if ((await tx.find("outbox", { key: mail.key })).length)
        return;
    const recipientAccountId=mail.channel==="EMAIL"?await emailBinding(tx,mail):undefined,retirement=mail.channel==="EMAIL"?await tx.get("operations",emailRetirementKey(mail.destination)):null;
    await tx.put("outbox", { ...mail,...(recipientAccountId?{recipientAccountId}:{}),...(typeof retirement?.payload.generation==="string"?{emailGeneration:retirement.payload.generation}:{}),createdAt:now.toISOString(), id: randomUUID(), state: "PENDING", attempts: 0, availableAt: now.toISOString(), leaseUntil: null });
}
export async function rateLimit(repo: Repository, key: string, limit: number, now: Date, minutes = 15, cost = 1) {
    if(!Number.isSafeInteger(cost)||cost<1||cost>limit)throw new AppError("Invalid request budget");
    await repo.transaction(["rate:" + hash(key)], async (tx) => {
        const id = hash(key), stored = await tx.get("rates", id), row = stored && Date.parse(stored.expiresAt) > now.getTime() ? stored : { id, count: 0, expiresAt: new Date(now.getTime() + minutes * 60000).toISOString() };
        if (row.count + cost > limit)
            throw new AppError("Too many attempts. Please try later.", 429);
        row.count += cost;
        await tx.put("rates", row);
    });
}
async function issue(tx: Transaction, purpose: Token["purpose"], subject: string, now: Date, minutes: number, context = "") {
    const raw = secret();
    await tx.put("tokens", { id: randomUUID(), hash: hash(raw), purpose, subject, context, expiresAt: new Date(now.getTime() + minutes * 60000).toISOString(), usedAt: null, attempts: 0 });
    return raw;
}
export async function register(repo: Repository, input: unknown, now: Date,browserProof?:string) {
    const v = input as {
        email?: unknown;
        password?: unknown;
        entry?: unknown;
    }, address = registrationAddress(email(v.email));
    const entry = v.entry === undefined || v.entry === null ? null : validEntryContext(v.entry);
    if (entry === undefined) throw new AppError("Choose a valid starting point");
    await rateLimit(repo, "register:" + address, 4, now, 60);
    const encoded = await passwordHash(v.password);
    await releaseDeletedEmail(repo,address,now);
    await mailCooldown(repo, "verification", address, now);
    return repo.transaction(["account:" + address], async (tx) => {
        const existing = (await tx.find("accounts", { email: address }))[0];
        const credentialMatches=await verifyPassword(typeof v.password==="string"?v.password:"",existing?.passwordHash??PASSWORD_PROFILE+":dummy-salt:"+"0".repeat(128));
        if(existing?.passwordHash.startsWith("scrypt-32768:"))await scrypt(typeof v.password==="string"?v.password:"","legacy-registration-cost-padding",2);
        if (existing) {
            // A registration retry must never replace existing credentials or saved setup.
            const eligible = !existing.deletedAt && !existing.verifiedAt && credentialMatches;
            if (eligible) {
                for (const old of await tx.find("tokens", { subject: existing.id, purpose: "VERIFY_EMAIL" }))
                    if (!old.usedAt) await tx.put("tokens", { ...old, usedAt: now.toISOString() });
                const token = await issue(tx, "VERIFY_EMAIL", existing.id, now, 60, hash(existing.passwordHash)+(browserProof?"|"+hash(browserProof):""));
                await enqueue(tx, { businessId: null, destination: address, channel: "EMAIL", kind: "VERIFY_EMAIL", body: token, key: "verify:" + existing.id + ":" + hash(token) }, now);
            }
            return { message: "Check your email.", registrationTicket: await issueRegistrationTicket(tx, eligible ? existing.id : null, eligible ? existing.passwordHash : null, browserProof, now) };
        }
        const id = randomUUID();
        await tx.put("accounts", { id, email: address, passwordHash: encoded, verifiedAt: null, createdAt: now.toISOString(), onboarding: emptyOnboarding(entry) });
        const token = await issue(tx, "VERIFY_EMAIL", id, now, 60, hash(encoded)+(browserProof?"|"+hash(browserProof):""));
        await enqueue(tx, { businessId: null, destination: address, channel: "EMAIL", kind: "VERIFY_EMAIL", body: token, key: "verify:" + id + ":" + hash(token) }, now);
        return { message: "Check your email.", registrationTicket: await issueRegistrationTicket(tx, id, encoded, browserProof, now) };
    });
}
export async function login(repo: Repository, address: unknown, password: unknown, now: Date) {
    if(typeof password!=="string"||!password.length)throw new AppError("Enter your password.");
    if(password.length>128)throw new AppError("Use a password of no more than 128 characters.");
    const normalized = email(address), pwd = password;
    try{await rateLimit(repo, "login:" + normalized, 10, now);}catch(error){if(error instanceof AppError&&error.status===429)throw new AppError("Too many login attempts. Please try again later.",429);throw error;}
    const account = await repo.transaction(["account:" + normalized], async (tx) => (await tx.find("accounts", { email: normalized }))[0] ?? null);
    // Same scrypt work for unknown accounts, without leaking account existence.
    const encoded = account?.passwordHash ?? PASSWORD_PROFILE + ":dummy-salt:" + "0".repeat(128);
    const valid = await verifyPassword(pwd, encoded);
    // Legacy verification remains exact; pad its lower work factor to the current failed-login cost.
    if(encoded.startsWith("scrypt-32768:")) await scrypt(pwd,"legacy-login-cost-padding",2);
    if (!valid || !account || account.deletedAt)
        throw new AppError("Incorrect email or password.", 401);
    if (!account.verifiedAt)
        throw new AppError("Please verify your email address.", 403);
    const upgraded = encoded.startsWith(PASSWORD_PROFILE + ":") ? null : await encodePassword(pwd);
    const token = secret(), csrf = secret();
    await repo.transaction(["account:" + account.id], async (tx) => {
        const current = await tx.get("accounts", account.id);
        if (!current || current.deletedAt || current.passwordHash !== encoded)
            throw new AppError("Sign in again", 401);
        if (upgraded) await tx.put("accounts", { ...current, passwordHash: upgraded });
        await tx.put("sessions", { id: randomUUID(), accountId: account.id, tokenHash: hash(token), csrf, expiresAt: new Date(now.getTime() + 7 * 86400000).toISOString() });
    });
    return { token, csrf };
}
export async function session(tx: Transaction, raw: string | undefined, now: Date) {
    if (!raw)
        throw new AppError("Sign in to continue", 401);
    const stored = (await tx.find("sessions", { tokenHash: hash(raw) }))[0];
    if (!stored || Date.parse(stored.expiresAt) <= now.getTime())
        throw new AppError("Sign in to continue", 401);
    const account = await tx.get("accounts", stored.accountId);
    if (!account?.verifiedAt || account.deletedAt)
        throw new AppError("Verify your email", 401);
    return { session: stored, account };
}
export async function ownerScope(tx: Transaction, raw: string | undefined, businessId: string, now: Date): Promise<Scope> {
    const { account } = await session(tx, raw, now), business = await tx.get("businesses", businessId);
    if (!business || business.ownerId !== account.id)
        throw new AppError("Business not found", 404);
    return { accountId: account.id, businessId };
}
export async function recover(repo: Repository, address: unknown, now: Date) {
    const normalized = email(address);
    await rateLimit(repo, "recover:" + normalized, 4, now, 60);
    await mailCooldown(repo, "reset", normalized, now);
    await repo.transaction(["account:" + normalized], async (tx) => {
        const account = (await tx.find("accounts", { email: normalized }))[0];
        if (!account || account.deletedAt)
            return;
        const token = await issue(tx, "RESET_PASSWORD", account.id, now, 20);
        await enqueue(tx, { businessId: null, destination: normalized, channel: "EMAIL", kind: "RESET_PASSWORD", body: token, key: "reset:" + hash(token) }, now);
    });
    return { message: "Check your email.", retryAfter: 60 };
}
export async function consumeAccountToken(repo: Repository, raw: unknown, purpose: "VERIFY_EMAIL" | "RESET_PASSWORD", password: unknown, now: Date) {
    const tokenHash = hash(string(raw, 100)), encoded = purpose === "RESET_PASSWORD" ? await passwordHash(password) : null;
    // Locate the account lock, then re-read every fact under the same lock as registration.
    const identity = await repo.transaction([], async tx => {
        const token = (await tx.find("tokens", { hash: tokenHash, purpose }))[0];
        return token ? tx.get("accounts", token.subject) : null;
    });
    if (!identity) throw new AppError("This verification link is invalid or expired");
    await repo.transaction(["token:" + tokenHash, "account:" + identity.email, "account:" + identity.id], async (tx) => {
        const token = (await tx.find("tokens", { hash: tokenHash, purpose }))[0];
        if (!token || token.usedAt || Date.parse(token.expiresAt) <= now.getTime())
            throw new AppError("This verification link is invalid or expired");
        const account = await tx.get("accounts", token.subject);
        if (!account || account.deletedAt)
            throw new AppError("Invalid account");
        if (purpose === "VERIFY_EMAIL" && (account.verifiedAt || token.context.split("|")[0] !== hash(account.passwordHash)))
            throw new AppError("This verification link is invalid or expired");
        if (encoded)
            account.passwordHash = encoded;
        else
            account.verifiedAt = now.toISOString();
        token.usedAt = now.toISOString();
        await tx.put("tokens", token);
        await tx.put("accounts", account);
        if (!encoded) {
            for (const t of await tx.find("tokens", { subject: account.id, purpose: "VERIFY_EMAIL" }))
                if (!t.usedAt) await tx.put("tokens", { ...t, usedAt: now.toISOString() });
        }
        if (encoded) {
            await enqueue(tx, { businessId: null, destination: account.email, channel: "EMAIL", kind: "SECURITY", body: "Your JobFray password was changed and existing sessions were revoked. If this was not you, recover your account immediately.", key: "security-password:" + token.id }, now);
            for (const device of await tx.find("push", { accountId: account.id, active: true }))
                await tx.put("push", { ...device, active: false });
            for (const s of await tx.find("sessions", { accountId: account.id }))
                await tx.remove("sessions", s.id);
            for (const t of await tx.find("tokens", { subject: account.id }))
                if (!t.usedAt)
                    await tx.put("tokens", { ...t, usedAt: now.toISOString() });
        }
    });
    return { message: purpose === "VERIFY_EMAIL" ? "Email verified. You can sign in." : "Password updated. Sign in with your new password." };
}

/** Resending preserves credentials and setup; its response never reveals account existence. */
export async function resendVerification(repo:Repository,address:unknown,now:Date){
 const normalized=email(address);await rateLimit(repo,"resend-verification:"+normalized,4,now,60);
 await mailCooldown(repo,"verification",normalized,now);
 await repo.transaction(["account:"+normalized],async tx=>{const account=(await tx.find("accounts",{email:normalized}))[0];if(!account||account.verifiedAt||account.deletedAt)return;
 const previous=await tx.find("tokens",{subject:account.id,purpose:"VERIFY_EMAIL"}),credential=hash(account.passwordHash),binding=previous.find(t=>t.context.split("|")[0]===credential&&t.context.split("|")[1])?.context.split("|")[1];
 for(const old of previous)if(!old.usedAt)await tx.put("tokens",{...old,usedAt:now.toISOString()});
 const raw=await issue(tx,"VERIFY_EMAIL",account.id,now,60,credential+(binding?"|"+binding:""));await enqueue(tx,{businessId:null,destination:normalized,channel:"EMAIL",kind:"VERIFY_EMAIL",body:raw,key:"verify:"+account.id+":"+hash(raw)},now);
 });return {message:"Check your email.",retryAfter:60};
}

/** Identical cooldowns apply before looking up either known or unknown addresses. */
export async function mailCooldown(repo:Repository,kind:"verification"|"reset",address:string,now:Date){
 await rateLimit(repo,"mail-cooldown:"+kind+":"+address,1,now,1);
}
async function issueRegistrationTicket(tx:Transaction,accountId:string|null,encoded:string|null,browserProof:string|undefined,now:Date){
 return issue(tx,"REQUEST_CAPABILITY",accountId??"unavailable:"+randomUUID(),now,60,"registration:"+(encoded?hash(encoded):secret())+"|"+hash(browserProof??secret()));
}
/** Browser-bound correction of an unverified registration; never merges into another account. */
export async function correctRegistrationEmail(repo:Repository,raw:string|undefined,browserProof:string,address:unknown,now:Date){
 const normalized=registrationAddress(email(address));await rateLimit(repo,"registration-correction:"+hash(browserProof),4,now,60);
 await releaseDeletedEmail(repo,normalized,now);
 await mailCooldown(repo,"verification",normalized,now);
 const hint=await repo.transaction([],async tx=>{const token=raw?(await tx.find("tokens",{hash:hash(raw),purpose:"REQUEST_CAPABILITY"}))[0]:undefined;return {token,account:token?await tx.get("accounts",token.subject):null};});
 await repo.transaction(["account:"+normalized,...(hint.account?["account:"+hint.account.id,"account:"+hint.account.email]:[])],async tx=>{
  const ticket=hint.token?await tx.get("tokens",hint.token.id):null,account=hint.account?await tx.get("accounts",hint.account.id):null;
  if(!ticket||ticket.usedAt||Date.parse(ticket.expiresAt)<=now.getTime()||!account||account.deletedAt||account.verifiedAt||ticket.context!=="registration:"+hash(account.passwordHash)+"|"+hash(browserProof))return;
  const target=(await tx.find("accounts",{email:normalized}))[0];if(target&&target.id!==account.id)return;
  const previousEmail=account.email;account.email=normalized;
  if(account.onboarding?.draft.profile.email.trim().toLowerCase()===previousEmail)account.onboarding={...account.onboarding,revision:account.onboarding.revision+1,draft:{...account.onboarding.draft,profile:{...account.onboarding.draft.profile,email:normalized}}};
  await tx.put("accounts",account);
  for(const old of await tx.find("tokens",{subject:account.id}))if(!old.usedAt&&(old.purpose==="VERIFY_EMAIL"||old.purpose==="RESET_PASSWORD"))await tx.put("tokens",{...old,usedAt:now.toISOString()});
  const token=await issue(tx,"VERIFY_EMAIL",account.id,now,60,hash(account.passwordHash)+"|"+hash(browserProof));
  await enqueue(tx,{businessId:null,destination:normalized,channel:"EMAIL",kind:"VERIFY_EMAIL",body:token,key:"verify:"+account.id+":"+hash(token)},now);
 });
 return {message:"Check your email.",retryAfter:60};
}

/** Password proof for scanner-safe cross-browser verification; never issues a session itself. */
export async function verificationCredentials(repo:Repository,address:unknown,password:unknown,now:Date){
 if(typeof password!=="string"||!password.length)throw new AppError("Enter your password.");if(password.length>128)throw new AppError("Use a password of no more than 128 characters.");
 const normalized=email(address);try{await rateLimit(repo,"login:"+normalized,10,now);}catch(error){if(error instanceof AppError&&error.status===429)throw new AppError("Too many login attempts. Please try again later.",429);throw error;}
 const account=await repo.transaction([],async tx=>(await tx.find("accounts",{email:normalized}))[0]),encoded=account?.passwordHash??PASSWORD_PROFILE+":dummy-salt:"+"0".repeat(128),valid=await verifyPassword(password,encoded);if(encoded.startsWith("scrypt-32768:"))await scrypt(password,"legacy-login-cost-padding",2);
 if(!valid||!account||account.deletedAt)throw new AppError("Incorrect email or password.",401);return account;
}
