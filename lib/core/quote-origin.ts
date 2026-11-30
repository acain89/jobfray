import type {Repository} from "./repository";
import {hostSlug} from "../domain/website";
import {trustedPrincipal} from "./edge";
import {AppError} from "./validation";
/** Owner-approved quote-only access on a verified, matching worker hostname. */
export async function tenantQuoteOrigin(request:Request,repo:Repository,businessId?:string):Promise<string|undefined>{
 const host=request.headers.get("host")??"";if(host==="jobfray.com"||["localhost","127.0.0.1"].includes(host.split(":")[0]!))return undefined;
 const slug=hostSlug(host);if(!slug)throw new AppError("Continue on JobFray to submit your request",403);
 trustedPrincipal(request);
 const b=await repo.transaction([],async tx=>(await tx.find("businesses",{slug,status:"PUBLISHED"},{limit:1}))[0]);
 if(!b?.published||businessId!==undefined&&b.id!==businessId)throw new AppError("Quote business does not match this website",403);
 return "https://"+host;
}
