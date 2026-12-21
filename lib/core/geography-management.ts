import {distanceMiles} from "./providers";
import {hash} from "./security";
import {randomUUID} from "node:crypto";
import type {Repository} from "./repository";
import type {Geocoder} from "./providers";
import {ownerScope,audit} from "./security";
import {businessOfferings} from "./business";
import {GEOGRAPHY_RESERVE_MILES,GEOGRAPHY_MARGIN_MILES,geographyProblem,publicGeography} from "./public-geography";
import {AppError,string,whole,number} from "./validation";
import {record,keys} from "../domain/validation";
/** Explicit owner change: recertify the public anchor and all active mobile limits atomically. */
export async function saveServiceArea(repo:Repository,token:string|undefined,businessId:string,input:unknown,geocoder:Geocoder,now:Date){
 const v=record(input);keys(v,["zip","maximumTravelMiles","revision","confirmed"]);
 const zip=string(v.zip,5),revision=whole(v.revision,0,2147483647);if(!/^\d{5}$/.test(zip)||v.confirmed!==true)throw new AppError("Confirm your public ZIP and service area.");
 await repo.transaction([],tx=>ownerScope(tx,token,businessId,now));const anchor=await geocoder.zip(zip);
 return repo.transaction(["tenant:"+businessId],async tx=>{
  const scope=await ownerScope(tx,token,businessId,now),business=(await tx.get("businesses",businessId))!;
  if(business.revision!==revision)throw new AppError("Settings changed. Reload and review your service area.",409);
  const offers=await businessOfferings(tx,businessId),active=offers.filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE")),mobile=active.filter(o=>o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE")));
  if(active.some(o=>o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("STOREFRONT")))&&zip!==business.zip)throw new AppError("Use your storefront's ZIP code for its public area.");
  const limit=mobile.length?number(v.maximumTravelMiles,0.01,500):undefined;
  const radius=limit===undefined?0:Math.floor(Math.min(limit-GEOGRAPHY_RESERVE_MILES-GEOGRAPHY_MARGIN_MILES,limit-distanceMiles(business,anchor)-GEOGRAPHY_MARGIN_MILES)*100)/100;
  if(mobile.length&&radius<0.01)throw new AppError("This travel distance cannot safely cover the selected public ZIP. Choose another ZIP or review your private operating location.",409);
  const proposed=limit===undefined?offers:offers.map(o=>mobile.some(m=>m.id===o.id)?{...o,configurations:o.configurations.map(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE")?{...c,radiusMiles:limit}:c)}:o);
  business.publicGeography=publicGeography({version:2,revision:randomUUID(),zip,label:"Service area "+zip,anchor,confirmedAt:now.toISOString(),coverage:Object.fromEntries(mobile.map(o=>[o.id,radius]))});
  if(limit!==undefined)business.maximumTravelMiles=limit;
  const problem=geographyProblem(business,proposed);if(problem)throw new AppError(problem,409);
  // BEFORE-row geography triggers validate each write. Missing coverage is
  // fail-closed; this bridge is never committed or visible outside the transaction.
  if(mobile.length)await tx.put("businesses",{...business,publicGeography:{...business.publicGeography,coverage:{}}});
  for(const offering of proposed)if(mobile.some(m=>m.id===offering.id))await tx.put("offerings",offering);
  business.revision++;await tx.put("businesses",business);await audit(tx,businessId,"SERVICE_AREA_CONFIRMED",scope.accountId,now);return {saved:true};
 });
}
export async function confirmPublicGeography(repo:Repository,token:string|undefined,businessId:string,input:unknown,geocoder:Geocoder,now:Date){
 const v=record(input);keys(v,["zip","coverage","revision","confirmed"]);const zip=string(v.zip,5);if(!/^\d{5}$/.test(zip)||v.confirmed!==true)throw new AppError("Confirm the public ZIP customers should see");const revision=whole(v.revision,0,2147483647);
 await repo.transaction([],tx=>ownerScope(tx,token,businessId,now));const anchor=await geocoder.zip(zip);
 return repo.transaction(["tenant:"+businessId],async tx=>{const scope=await ownerScope(tx,token,businessId,now),b=(await tx.get("businesses",businessId))!;if(b.revision!==revision)throw new AppError("Settings changed. Reload and review your service area.",409);
 const offers=await businessOfferings(tx,businessId),coverage=record(v.coverage),ids=offers.filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE"))).map(o=>o.id);if(Object.keys(coverage).some(id=>!ids.includes(id))||ids.some(id=>coverage[id]===undefined))throw new AppError("Review coverage for each active mobile service");
 b.publicGeography=publicGeography({version:2,revision:randomUUID(),zip,label:"Service area "+zip,anchor,confirmedAt:now.toISOString(),coverage});const problem=geographyProblem(b,offers);if(problem)throw new AppError(problem,409);
 b.revision++;await tx.put("businesses",b);await audit(tx,b.id,"PUBLIC_GEOGRAPHY_CONFIRMED",scope.accountId,now);return {saved:true};});
}

/** Review shared operational limits against the stable, already-confirmed anchor. */
export async function automaticPublicArea(repo:Repository,token:string|undefined,businessId:string,now:Date,confirmation?:{revision:number;fingerprint:string}){
 return repo.transaction(confirmation?["tenant:"+businessId]:[],async tx=>{const scope=await ownerScope(tx,token,businessId,now),b=(await tx.get("businesses",businessId))!;
 if(!b.publicGeography||b.maximumTravelMiles===undefined)throw new AppError("Review your location in setup before confirming coverage",409);
 const g=b.publicGeography,limit=b.maximumTravelMiles,radius=Math.floor(Math.min(limit-GEOGRAPHY_RESERVE_MILES-GEOGRAPHY_MARGIN_MILES,limit-distanceMiles(b,g.anchor)-GEOGRAPHY_MARGIN_MILES)*100)/100;
 if(radius<0.01)throw new AppError("Your travel radius cannot safely cover this public area. Review your private operating location.",409);
 const offers=await businessOfferings(tx,b.id),coverage=Object.fromEntries(offers.filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE"))).map(o=>[o.id,radius]));
 const fingerprint=hash(JSON.stringify([b.revision,b.latitude,b.longitude,g.revision,limit,coverage])),proposal={label:g.label,zip:g.zip,radius,revision:b.revision,fingerprint};
 if(confirmation){if(confirmation.revision!==b.revision||confirmation.fingerprint!==fingerprint)throw new AppError("Your area changed. Review it again.",409);
 b.publicGeography={...g,revision:randomUUID(),confirmedAt:now.toISOString(),coverage};const problem=geographyProblem(b,offers);if(problem)throw new AppError(problem,409);b.revision++;await tx.put("businesses",b);await audit(tx,b.id,"PUBLIC_GEOGRAPHY_CONFIRMED",scope.accountId,now);}
 return proposal;});
}
