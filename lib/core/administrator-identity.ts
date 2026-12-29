import type {Account} from "./model";
/** Email is an eligibility list, never an identity grant. Operator-pinned IDs cannot transfer on reuse. */
export function administratorAllowed(account:Account,emails:readonly string[],env:Readonly<Record<string,string|undefined>>=process.env){
 const raw=env.JOBFRAY_ADMIN_ACCOUNT_IDS??"",ids=raw?raw.split(","):[];
 if(ids.some(id=>! /^[A-Za-z0-9_-]{1,100}$/.test(id)))return false;
 return Boolean(account.verifiedAt&&!account.deletedAt&&emails.includes(account.email)&&ids.includes(account.id));
}
