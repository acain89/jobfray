import {RefundFixtureAdapter} from "./financial-provider-fixture";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { register, consumeAccountToken, login, recover, hash, verifyPassword } from "../lib/core/security";
import { MemoryRepository } from "../lib/core/repository";
import { fixture, input, paid, now } from "./provider-fixtures";
import { requestRefund } from "../lib/core/administration";
import { PaymentOperations } from "../lib/core/payment-operations";
import { StripeAdapter } from "../lib/integrations/stripe";
import { ADMIN_REFUND_REASONS, refundAuthorized } from "../lib/core/refund-authorization";
import { storedDocument } from "../lib/core/documents";
const { workerMode, runProductionWorker } = createRequire(import.meta.url)("../scripts/production-worker.mjs");
const { createWorker } = createRequire(import.meta.url)("../workers/jobfray-ingress.mjs");
const address = "ownership@example.test", firstPassword = "First registrant password 42", ownerPassword = "Intended owner password 43";
async function verification(repo: MemoryRepository) {
    return repo.transaction([], async tx => {
        const account = (await tx.find("accounts", { email: address }))[0]!;
        const token = (await tx.find("tokens", { subject: account.id, purpose: "VERIFY_EMAIL", usedAt: null }))[0]!;
        const mail = (await tx.find("outbox", { kind: "VERIFY_EMAIL" })).find(m => hash(m.body) === token.hash)!;
        return { account, token: mail.body };
    });
}
test("registration never replaces an existing unverified or verified credential", async () => {
 const repo=new MemoryRepository();await register(repo,{email:address,password:firstPassword},now);const old=await verification(repo),later=new Date(now.getTime()+60000);
 await register(repo,{email:address,password:ownerPassword},later);
 assert.equal((await verification(repo)).account.passwordHash,old.account.passwordHash);
 await consumeAccountToken(repo,old.token,"VERIFY_EMAIL",null,now);
 assert.ok((await login(repo,address,firstPassword,now)).token);
 await assert.rejects(login(repo,address,ownerPassword,now));
 await assert.rejects(consumeAccountToken(repo,old.token,"VERIFY_EMAIL",null,now));
});

test("legacy unbound verification links fail closed and expired links never activate credentials", async () => {
    for (const legacy of [true, false]) {
        const repo = new MemoryRepository(); await register(repo, { email: address, password: ownerPassword }, now);
        const current = await verification(repo);
        if (legacy) await repo.transaction([], async tx => { const t = (await tx.find("tokens", { hash: hash(current.token) }))[0]!; await tx.put("tokens", { ...t, context: "" }); });
        await assert.rejects(consumeAccountToken(repo, current.token, "VERIFY_EMAIL", null, legacy ? now : new Date(now.getTime() + 3600001)));
        assert.equal((await repo.transaction([], tx => tx.get("accounts", current.account.id)))?.verifiedAt, null);
    }
});
test("parallel registration and token consumption have a single credential winner", async () => {
    const repo = new MemoryRepository();
    const registrations=await Promise.allSettled([register(repo, { email: address, password: firstPassword }, now), register(repo, { email: address, password: ownerPassword }, now)]);assert.equal(registrations.filter(v=>v.status==="fulfilled").length,1);
    const current = await verification(repo);
    const outcomes = await Promise.allSettled([consumeAccountToken(repo, current.token, "VERIFY_EMAIL", null, now), consumeAccountToken(repo, current.token, "VERIFY_EMAIL", null, now)]);
    assert.equal(outcomes.filter(v => v.status === "fulfilled").length, 1);
    const a = (await repo.transaction([], tx => tx.get("accounts", current.account.id)))!;
    assert.equal(a.passwordHash, current.account.passwordHash);
    assert.notEqual(await verifyPassword(firstPassword, a.passwordHash), await verifyPassword(ownerPassword, a.passwordHash));
});
test("registration racing verification cannot replace a verified credential", async () => {
    const repo = new MemoryRepository(); await register(repo, { email: address, password: firstPassword }, now);
    const old = await verification(repo);
    const outcomes = await Promise.allSettled([register(repo, { email: address, password: ownerPassword }, now), consumeAccountToken(repo, old.token, "VERIFY_EMAIL", null, now)]);
    const a = (await repo.transaction([], tx => tx.get("accounts", old.account.id)))!;
    if (outcomes[1]!.status === "fulfilled") assert.equal(a.passwordHash, old.account.passwordHash);
    else { assert.equal(a.verifiedAt, null); await consumeAccountToken(repo, (await verification(repo)).token, "VERIFY_EMAIL", null, now); await login(repo, address, ownerPassword, now); }
});
test("registration cannot revoke recovery; password reset revokes sessions and verification links",async()=>{
 const repo=new MemoryRepository();await register(repo,{email:address,password:firstPassword},now);const old=await verification(repo);await recover(repo,address,now);
 const reset=(await repo.transaction([],tx=>tx.find("outbox",{kind:"RESET_PASSWORD"})))[0]!.body;
 await register(repo,{email:address,password:ownerPassword},new Date(now.getTime()+60000));
 await consumeAccountToken(repo,reset,"RESET_PASSWORD",ownerPassword,now);
 assert.equal(await repo.transaction([],tx=>tx.count("sessions",{})),0);
 await assert.rejects(consumeAccountToken(repo,old.token,"VERIFY_EMAIL",null,now));
 await assert.rejects(login(repo,address,ownerPassword,now),{status:403});
 const {resendVerification}=await import("../lib/core/security");await resendVerification(repo,address,new Date(now.getTime()+120000));
 await consumeAccountToken(repo,(await verification(repo)).token,"VERIFY_EMAIL",null,new Date(now.getTime()+120000));
 assert.ok((await login(repo,address,ownerPassword,new Date(now.getTime()+120000))).token);
});

const adapter = (methods: Partial<StripeAdapter>) => new RefundFixtureAdapter(methods);
async function settled() {
    const f = await fixture(), checkout = await f.service.checkout(input(f), f.capability, "stabilization", now, "synthetic-browser-capability-binding");
    await paid(f, checkout); return { ...f, checkout };
}
test("all administrator reasons have authority-checked, idempotent financial processing and refund projections", async () => {
    for (const reason of ADMIN_REFUND_REASONS) {
        const f = await settled(), admins = ["owner@example.test"];
        const facts = await f.repo.transaction([], async tx => ({ events: await tx.find("events", {}), snapshots: await tx.find("snapshots", {}) }));
        const [refund, duplicate] = await Promise.all([requestRefund(f.repo, f.owner.token, admins, f.business.id, f.checkout.requestId, reason, now), requestRefund(f.repo, f.owner.token, admins, f.business.id, f.checkout.requestId, reason, now)]);
        assert.equal(refund.id, duplicate.id);
        assert.equal((await f.service.confirmation(f.checkout.confirmationToken)).refundState, "PENDING");
        let creates = 0, polls = 0;
        const ops = new PaymentOperations(f.repo, adapter({ refund: async () => { creates++; return { id: "re_synthetic", state: "pending", amountCents: 300 }; }, refundStatus: async () => { polls++; return { id: "re_synthetic", paymentId: refund.paymentId, state: "succeeded", amountCents: 300 }; } }), f.service, admins);
        await ops.run(now); assert.equal((await f.service.confirmation(f.checkout.confirmationToken)).refundState, "PENDING");
        await ops.run(new Date(now.getTime() + 120000)); await ops.run(new Date(now.getTime() + 180000));
        assert.equal(creates, 1); assert.equal(polls, 1);
        const receipt = await f.service.confirmation(f.checkout.confirmationToken);
        assert.equal(receipt.refundState, "REFUNDED"); assert.equal(receipt.request?.payment, "REFUNDED"); assert.equal(receipt.status, "CONFIRMED");
        assert.deepEqual(await f.repo.transaction([], async tx => ({ events: await tx.find("events", {}), snapshots: await tx.find("snapshots", {}) })), facts);
    }
});
test("refund authority rejects invalid or unbound issuers while preserving previously bound obligations", async () => {
    const f = await settled(), admins = ["owner@example.test"];
    await assert.rejects(requestRefund(f.repo, f.owner.token, [], f.business.id, f.checkout.requestId, "DISCRETIONARY", now));
    await assert.rejects(requestRefund(f.repo, f.owner.token, admins, "other-business", f.checkout.requestId, "DISCRETIONARY", now));
    await assert.rejects(requestRefund(f.repo, f.owner.token, admins, f.business.id, f.checkout.requestId, "UNAPPROVED", now));
    const row = await requestRefund(f.repo, f.owner.token, admins, f.business.id, f.checkout.requestId, "DISCRETIONARY", now);
    assert.equal(await f.repo.transaction([], tx => refundAuthorized(tx, row, admins)), true);
    assert.equal(await f.repo.transaction([], tx => refundAuthorized(tx, { ...row, id: "forged", businessId: "other-business" }, admins)), false);
    assert.equal(await f.repo.transaction([], tx => refundAuthorized(tx, row, [])), true, "Issued bound obligations survive grant rotation");
    const legacy={...row,id:"legacy-unbound-refund"},missing={...row,id:"missing-issuer-refund"};
    await f.repo.transaction([],async tx=>{for(const [id,actor] of [[legacy.id,f.business.ownerId],[missing.id,"missing-account"]])await tx.put("audits",{id:"audit-"+id,businessId:f.business.id,requestId:f.checkout.requestId,actor:actor!,action:"REFUND_AUTHORIZED:"+id+":DISCRETIONARY",at:now.toISOString()});});
    assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,legacy,admins)),true);
    assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,legacy,[])),false,"Legacy evidence still requires original administrator eligibility");
    assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,missing,admins)),false,"A missing issuer cannot authorize a refund");
    let calls = 0; await new PaymentOperations(f.repo, adapter({ refund: async () => { calls++; return {id:"re_bound_obligation",state:"succeeded",amountCents:300}; } }), f.service, []).run(now);
    assert.equal(calls, 1); assert.equal((await f.service.confirmation(f.checkout.confirmationToken)).refundState, "REFUNDED");
    assert.throws(() => storedDocument("refunds", { ...row, state: "succeeded" }));
});
test("failed provider refunds project attention without claiming completion", async () => {
    const f = await settled(), admins = ["owner@example.test"];
    await requestRefund(f.repo, f.owner.token, admins, f.business.id, f.checkout.requestId, "LEGAL_REQUIREMENT", now);
    await new PaymentOperations(f.repo, adapter({ refund: async () => ({ id: "re_failed", state: "failed", amountCents: 300 }) }), f.service, admins).run(now);
    const receipt = await f.service.confirmation(f.checkout.confirmationToken);
    assert.equal(receipt.refundState, "FAILED"); assert.equal(receipt.request?.payment, "REFUND_REQUIRED");
});
test("bounded refund cursor advances past leased and delayed operations to later eligible refunds", async () => {
    const f = await settled(), admins = ["owner@example.test"];
    const row = await requestRefund(f.repo, f.owner.token, admins, f.business.id, f.checkout.requestId, "DISCRETIONARY", now);
    await f.repo.transaction([], async tx => {
        for (let i = 0; i < 60; i++) {
            const id = "!aa-" + String(i).padStart(3, "0");
            await tx.put("refunds", { ...row, id, paymentId: "pi_ineligible_" + i });
            await tx.put("operations", { id: "refund-operation:" + id, businessId: row.businessId, kind: "REFUND", state: i % 2 ? "RUNNING" : "PENDING", availableAt: new Date(now.getTime() + 3600000).toISOString(), leaseUntil: i % 2 ? new Date(now.getTime() + 3600000).toISOString() : null, attempts: 1, payload: {} });
        }
    });
    let calls = 0; const ops = new PaymentOperations(f.repo, adapter({ refund: async () => { calls++; return { id: "re_eligible", state: "succeeded", amountCents: 300 }; } }), f.service, admins);
    assert.equal((await ops.run(now)).refunds, 0);
    assert.equal((await ops.run(now)).refunds, 1); assert.equal(calls, 1);
});
test("confirmation abuse is principal-isolated and does not persist access tokens in throttle metadata", async () => {
    const f = await settled();
    for (let i = 0; i < 60; i++) await assert.rejects(f.service.openConfirmation("invalid-" + i, "abusive-trusted-ip", now), /not found/);
    await assert.rejects(f.service.openConfirmation(f.checkout.confirmationToken, "abusive-trusted-ip", now), /Too many/);
    assert.equal((await f.service.openConfirmation(f.checkout.confirmationToken, "unrelated-trusted-ip", now)).status, "CONFIRMED");
    const rates = await f.repo.transaction([], tx => tx.find("rates", {}));
    assert.ok(!JSON.stringify(rates).includes(f.checkout.confirmationToken));
    assert.ok(!rates.some(r => r.id === hash("confirmation-open")));
});
test("Node scheduler sends financial mode with Checkout off, rejects unsupported modes and never silently downgrades", async () => {
    const gates = { JOBFRAY_PRODUCTION_PROVIDERS: "1", JOBFRAY_PROVIDER_OPERATIONS_ENABLED: "1", JOBFRAY_RELEASE_PROVIDERS_VERIFIED: "1", JOBFRAY_DATABASE_ENABLED: "1", JOBFRAY_RELEASE_DB_VERIFIED: "1", JOBFRAY_CHECKOUT_ENABLED: "0" };
    const env = { ...gates, JOBFRAY_WORKER_MODE: "financial", JOBFRAY_PUBLIC_ORIGIN: "https://jobfray.com", JOBFRAY_BASE_HOST: "jobfray.com", JOBFRAY_WORKER_KEY: "synthetic-worker-key-".repeat(3) };
    assert.equal(workerMode(env), "financial"); assert.throws(()=>workerMode({}),/Invalid worker mode/);assert.equal(workerMode({JOBFRAY_WORKER_MODE:"read_only"}),"read_only");
    for (const mode of ["full", "", "typo"]) assert.throws(() => workerMode({ ...env, JOBFRAY_WORKER_MODE: mode }), /Invalid/);
    assert.throws(() => workerMode({ ...env, JOBFRAY_RELEASE_DB_VERIFIED: "0" }), /not authorized/);
    let calls = 0;
    const transport = async (_url: URL, init: RequestInit) => { calls++; assert.equal(new Headers(init.headers).get("x-jobfray-worker-mode"), "financial"); return Response.json({ mode: "financial", executionAccepted: true }); };
    await runProductionWorker(env, transport); assert.equal(calls, 1);
    await assert.rejects(runProductionWorker({ ...env, JOBFRAY_PRODUCTION_PROVIDERS: "0" }, transport)); assert.equal(calls, 1);
    await assert.rejects(runProductionWorker(env, async () => Response.json({ mode: "read_only" })), /mismatch/);
    for (const mode of ["full", "", "typo"]) await assert.rejects(createWorker(async () => { throw Error("must not fetch"); }).scheduled({ scheduledTime: now.getTime() }, { SCHEDULER_ENABLED: "1", SCHEDULER_MODE: mode, JOBFRAY_WORKER_KEY: env.JOBFRAY_WORKER_KEY, JOBFRAY_EDGE_SECRET: env.JOBFRAY_WORKER_KEY }), /Invalid scheduler mode/);
});


 test("duplicate-charge refund preserves the fulfilled booking and its original settled payment", async () => {
    const f = await settled();
    const original = (await f.repo.transaction([], tx => tx.get("requests", f.checkout.requestId)))!;
    const event = f.payments.signed({ eventId: "duplicate-financial-event", intentId: original.paymentIntentId!, paymentId: "mock_duplicate_charge", requestId: original.id, amountCents: 300, currency: "USD" });
    await f.service.paymentEvent(event.payload, event.signature, now);
    let calls = 0;
    const ops = new PaymentOperations(f.repo, adapter({ refund: async id => { calls++; assert.equal(id, "mock_duplicate_charge"); return { id: "re_duplicate", state: "succeeded", amountCents: 300 }; } }), f.service);
    await ops.run(now); await f.service.paymentEvent(event.payload, event.signature, now); await ops.run(now);
    const receipt = await f.service.confirmation(f.checkout.confirmationToken);
    assert.equal(calls, 1); assert.equal(receipt.status, "CONFIRMED"); assert.equal(receipt.request?.payment, "SUCCEEDED");
    assert.equal(receipt.request?.settledPaymentId, original.settledPaymentId); assert.equal(receipt.request?.confirmedAt, original.confirmedAt);
    assert.equal(receipt.refundState, "REFUNDED");
});
test("historical administrative authorization remains usable only with verified allowlisted authority and exact payment binding", async () => {
    const f = await settled(), admins = ["owner@example.test"];
    const row = await requestRefund(f.repo, f.owner.token, admins, f.business.id, f.checkout.requestId, "LEGAL_REQUIREMENT", now);
    const account = (await f.repo.transaction([], tx => tx.find("accounts", { email: admins[0]! })))[0]!;
    const legacy = { ...row, id: "legacy-refund" };
    await f.repo.transaction([], tx => tx.put("audits", { id: "legacy-authorization", businessId: row.businessId, requestId: row.requestId, action: "REFUND_REQUESTED:LEGAL_REQUIREMENT", actor: account.id, at: row.createdAt }));
    assert.equal(await f.repo.transaction([], tx => refundAuthorized(tx, legacy, admins)), true);
    assert.equal(await f.repo.transaction([], tx => refundAuthorized(tx, { ...legacy, paymentId: "different-payment" }, admins)), false);
    assert.equal(await f.repo.transaction([], tx => refundAuthorized(tx, { ...legacy, createdAt: new Date(now.getTime() + 1).toISOString() }, admins)), false);
    assert.equal(await f.repo.transaction([], tx => refundAuthorized(tx, { ...legacy, reason: "PROVIDER_REQUIREMENT" }, admins)), false);
});
