// Explicit synthetic owner confirmation for modern fixtures; never migrates historical records.
import type {Repository} from "../lib/core/repository";
import {confirmPublicGeography} from "../lib/core/geography-management";
import {MockGeocoder} from "../lib/core/providers";
export async function confirmFixtureGeography(repo:Repository,token:string,businessId:string,now:Date){
 await repo.transaction([],async tx=>{const b=(await tx.get("businesses",businessId))!;if(!b.storefrontHours){b.storefrontHours={weekly:Object.fromEntries([0,1,2,3,4,5,6].map(d=>[d,[{start:0,end:1440}]])),exceptions:{},blocked:[]};await tx.put("businesses",b);}});
 const {b,offers}=await repo.transaction([],async tx=>({b:(await tx.get("businesses",businessId))!,offers:await tx.find("offerings",{businessId})}));
 const coverage=Object.fromEntries(offers.filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE"))).map(o=>[o.id,8]));
 await confirmPublicGeography(repo,token,businessId,{zip:"78701",coverage,revision:b.revision,confirmed:true},new MockGeocoder(),now);
}
