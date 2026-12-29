import {randomUUID} from "node:crypto";
import type {Repository,Transaction} from "./repository";
import type {Account,Token} from "./model";
import {consumeAccountToken,hash,verificationCredentials,secret} from "./security";
import {AppError,string} from "./validation";
export type VerificationState="INVALID"|"EXPIRED"|"SUPERSEDED"|"ALREADY_VERIFIED"|"SIGN_IN"|"VERIFIED";
const messages:Record<VerificationState,string>={INVALID:"This verification link is invalid. Request a fresh email.",EXPIRED:"This verification link has expired. Request a fresh email.",SUPERSEDED:"A newer verification email was sent. Use the latest link or request a fresh email.",ALREADY_VERIFIED:"Your email is already verified. Sign in to continue.",SIGN_IN:"Sign in to verify your email and continue setup.",VERIFIED:"Email verified."};
async function read(tx:Transaction,digest:string){const token=(await tx.find("tokens",{hash:digest,purpose:"VERIFY_EMAIL"}))[0];return {token,account:token?await tx.get("accounts",token.subject):null};}
function state(token:Token|undefined,account:Account|null,now:Date):VerificationState|undefined {if(!token||!account||account.deletedAt)return "INVALID";if(account.verifiedAt)return "ALREADY_VERIFIED";if(token.usedAt||token.context.split("|")[0]!==hash(account.passwordHash))return "SUPERSEDED";if(Date.parse(token.expiresAt)<=now.getTime())return "EXPIRED";}
/** GETs never consume tokens. Automatic POSTs require the original registration browser's CSRF secret. */
export async function completeEmailVerification(repo:Repository,raw:unknown,browserProof:string,now:Date,credentials?:{email:unknown;password:unknown}){
 const digest=hash(string(raw,100)),hint=await repo.transaction([],tx=>read(tx,digest)),initial=state(hint.token,hint.account,now);
 const reply=(value:VerificationState)=>({state:value,message:messages[value]});
 if(initial&&initial!=="ALREADY_VERIFIED"||!hint.account||!hint.token)return reply(initial??"INVALID");
 if(credentials){const identity=await verificationCredentials(repo,credentials.email,credentials.password,now);if(identity.id!==hint.account.id||identity.passwordHash!==hint.account.passwordHash)throw new AppError("Incorrect email or password.",401);}
 else {if(initial==="ALREADY_VERIFIED")return reply(initial);if(!browserProof||hint.token.context.split("|")[1]!==hash(browserProof))return reply("SIGN_IN");}
 return repo.transaction(["token:"+digest,"account:"+hint.account.email,"account:"+hint.account.id],async tx=>{
 const current=await read(tx,digest),currentState=state(current.token,current.account,now);if(currentState&&!(currentState==="ALREADY_VERIFIED"&&credentials))return reply(currentState);
 if(!current.token||!current.account)return reply("INVALID");
 if(current.account.passwordHash!==hint.account!.passwordHash)return reply("SUPERSEDED");
 if(!credentials&&current.token.context.split("|")[1]!==hash(browserProof))return reply("SIGN_IN");
 const within:Repository={transaction:async(_locks,fn)=>fn(tx)};if(!current.account.verifiedAt)await consumeAccountToken(within,raw,"VERIFY_EMAIL",null,now);
 const token=secret(),csrf=secret();await tx.put("sessions",{id:randomUUID(),accountId:current.account.id,tokenHash:hash(token),csrf,expiresAt:new Date(now.getTime()+7*86400000).toISOString()});return {...reply("VERIFIED"),token,csrf};
 });
}
