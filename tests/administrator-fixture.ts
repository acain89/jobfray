import type {Repository} from "../lib/core/repository";
import {session} from "../lib/core/security";
/** Explicit operator provisioning in isolated tests; production registration never pins an ID. */
export async function pinFixtureAdministrator(repo:Repository,token:string,now:Date){const account=await repo.transaction([],async tx=>(await session(tx,token,now)).account);const ids=new Set((process.env.JOBFRAY_ADMIN_ACCOUNT_IDS??"").split(",").filter(Boolean));ids.add(account.id);process.env.JOBFRAY_ADMIN_ACCOUNT_IDS=[...ids].join(",");return account.id;}
