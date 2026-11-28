import {randomUUID} from "node:crypto";
import type {Repository} from "./repository";
import type {Geocoder} from "./providers";
import {ownerScope,audit} from "./security";
import {businessOfferings} from "./business";
import {geographyProblem,publicGeography} from "./public-geography";
import {AppError,string,whole} from "./validation";
import {record,keys} from "../domain/validation";
export async function confirmPublicGeography(repo:Repository,token:string|undefined,businessId:string,input:unknown,geocoder:Geocoder,now:Date){
 const v=record(input);keys(v,["zip","coverage","revision","confirmed"]);const zip=string(v.zip,5);if(!/^\d{5}$/.test(zip)||v.confirmed!==true)throw new AppError("Confirm the public ZIP customers should see");const revision=whole(v.revision,0,2147483647);
 await repo.transaction([],tx=>ownerScope(tx,token,businessId,now));const anchor=await geocoder.zip(zip);
 return repo.transaction(["tenant:"+businessId],async tx=>{const scope=await ownerScope(tx,token,businessId,now),b=(await tx.get("businesses",businessId))!;if(b.revision!==revision)throw new AppError("Settings changed. Reload and review your service area.",409);
 const offers=await businessOfferings(tx,businessId),coverage=record(v.coverage),ids=offers.filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE"))).map(o=>o.id);if(Object.keys(coverage).some(id=>!ids.includes(id))||ids.some(id=>coverage[id]===undefined))throw new AppError("Review coverage for each active mobile service");
 b.publicGeography=publicGeography({version:2,revision:randomUUID(),zip,label:"Service area "+zip,anchor,confirmedAt:now.toISOString(),coverage});const problem=geographyProblem(b,offers);if(problem)throw new AppError(problem,409);
 b.revision++;await tx.put("businesses",b);await audit(tx,b.id,"PUBLIC_GEOGRAPHY_CONFIRMED",scope.accountId,now);return {saved:true};});
}
