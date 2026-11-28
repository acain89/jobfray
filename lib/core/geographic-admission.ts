import {createHmac} from "node:crypto";
import type {Repository,Transaction} from "./repository";
import type {Geocoder,Point} from "./providers";
import {assertGeography,checkAddress} from "./public-geography";
import {businessOfferings} from "./business";
import {AppError} from "./validation";
import {audit} from "./security";
export interface Eligibility {id:string;revision:string;businessId:string;offeringId:string;expiresAt:string;point:Point}
/** Internal server-side proofs. No contact values, coordinates or matching hashes go to clients. */
export class GeographicAdmission {
 constructor(private repo:Repository,private geocoder:Geocoder,private key:string) {if(key.length<32)throw new Error("Geography key unavailable");}
 private digest(value:string){return createHmac("sha256",this.key).update("geo-admission:v2:"+value).digest("hex");}
 async address(input:{browser:string;principal:string;businessId:string;offeringId:string;address:string;request:string},now:Date):Promise<Eligibility>{
 try{return await this.issueAddress(input,now);}catch(error){
  if(error instanceof AppError&&error.status===503)await this.repo.transaction(["tenant:"+input.businessId],async tx=>{if(await tx.get("businesses",input.businessId))await tx.put("operations",{id:"geography-attention:"+input.businessId,businessId:input.businessId,kind:"GEOGRAPHY_ATTENTION",state:"FAILED",attempts:0,leaseUntil:null,availableAt:now.toISOString(),payload:{reason:"PUBLIC_COVERAGE_OR_PROVIDER_REVIEW"}});});
  throw error;
 }
 }
 private async issueAddress(input:{browser:string;principal:string;businessId:string;offeringId:string;address:string;request:string},now:Date):Promise<Eligibility>{
 if(!input.browser||!input.principal||!input.request)throw new AppError("Address verification unavailable",503);
 const normalized=input.address.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase(),address=this.digest("address:"+normalized),scope=this.digest(JSON.stringify([input.browser,input.businessId,input.offeringId,"MOBILE",input.request,address])),id="geo-proof:"+scope;
 const groups:[[string,number],[string,number],[string,number]]=[["business:"+input.businessId+":"+input.browser,5],["browser:"+input.browser,20],["ip:"+input.principal,100]];
 const buckets=groups.map(([signal,limit])=>({signal:this.digest(signal),limit}));
 // Commit the cost budget separately: subsequent geocoder/eligibility failures cannot roll it back.
 await this.repo.transaction(buckets.map(b=>"geo-budget:"+b.signal),async tx=>{
  for(const b of buckets){const bucketId="geo-budget:"+b.signal,row=await tx.get("operations",bucketId);const previous=row?.payload.entries;const entries=Array.isArray(previous)?previous.filter((v):v is {address:string;at:string}=>typeof v==="object"&&v!==null&&"address" in v&&typeof v.address==="string"&&"at" in v&&typeof v.at==="string"&&Date.parse(v.at)>now.getTime()-86400000):[];
   if(!entries.some(e=>e.address===address)){if(entries.length>=b.limit)throw new AppError("Too many address checks. Please try later.",429);entries.push({address,at:now.toISOString()});}
   await tx.put("operations",{id:bucketId,businessId:null,kind:"GEOGRAPHY_BUDGET",state:"DONE",attempts:0,leaseUntil:null,availableAt:new Date(now.getTime()+86400000).toISOString(),payload:{entries}});
  }
 });
 const read=async(tx:Transaction)=>{const b=await tx.get("businesses",input.businessId),o=await tx.get("offerings",input.offeringId);if(!b||!o||o.businessId!==b.id||!o.active||b.status!=="PUBLISHED"||!b.published||!b.modes.includes("SERVICE")||!o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE")))throw new AppError("Service unavailable",404);assertGeography(b,await businessOfferings(tx,b.id));return {b,o};};
 const cached=await this.repo.transaction(["tenant:"+input.businessId],async tx=>{const {b,o}=await read(tx),proof=await tx.get("operations",id);if(proof&&proof.payload.revision===b.publicGeography!.revision&&Date.parse(proof.availableAt)>now.getTime()){
  const point=proof.payload.point;if(typeof point==="object"&&point!==null&&"latitude" in point&&typeof point.latitude==="number"&&"longitude" in point&&typeof point.longitude==="number"){const checked={latitude:point.latitude,longitude:point.longitude};checkAddress(b,o,checked);return {id,revision:b.publicGeography!.revision,businessId:b.id,offeringId:o.id,expiresAt:proof.availableAt,point:checked};}}
 return null;});if(cached)return cached;
 // Configuration is checked before geocoding as well as after it, uniformly for every address.
 const point=await this.geocoder.address(input.address);
 return this.repo.transaction(["tenant:"+input.businessId],async tx=>{const {b,o}=await read(tx);checkAddress(b,o,point);const expiresAt=new Date(now.getTime()+600000).toISOString(),revision=b.publicGeography!.revision;
 const attention=await tx.get("operations","geography-attention:"+b.id);if(attention?.state==="FAILED"){await tx.put("operations",{...attention,state:"DONE",payload:{...attention.payload,resolvedAt:now.toISOString(),resolution:"ADDRESS_ELIGIBILITY_SUCCEEDED"}});await audit(tx,b.id,"GEOGRAPHY_AVAILABILITY_RESTORED","SYSTEM",now);}
 await tx.put("operations",{id,businessId:b.id,kind:"GEOGRAPHY_PROOF",state:"DONE",attempts:0,leaseUntil:null,availableAt:expiresAt,payload:{revision,point,offeringId:o.id,fulfillment:"MOBILE",scope}});
 return {id,revision,businessId:b.id,offeringId:o.id,expiresAt,point};});
 }
 async assert(tx:Transaction,proof:Eligibility,now:Date){const b=await tx.get("businesses",proof.businessId),o=await tx.get("offerings",proof.offeringId),stored=await tx.get("operations",proof.id);
 if(!b||!b.published||b.status!=="PUBLISHED"||!b.modes.includes("SERVICE")||!o||o.businessId!==b.id||!o.active||!stored||stored.kind!=="GEOGRAPHY_PROOF"||stored.businessId!==proof.businessId||stored.payload.offeringId!==proof.offeringId||stored.payload.fulfillment!=="MOBILE"||stored.id!=="geo-proof:"+stored.payload.scope||JSON.stringify(stored.payload.point)!==JSON.stringify(proof.point)||stored.payload.revision!==proof.revision||b.publicGeography?.revision!==proof.revision||stored.availableAt!==proof.expiresAt||Date.parse(proof.expiresAt)<=now.getTime())throw new AppError("Service area changed or address check expired. Please retry.",409);
 assertGeography(b,await businessOfferings(tx,b.id));checkAddress(b,o,proof.point);
 }
}
