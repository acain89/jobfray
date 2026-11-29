import type {OnboardingDraft,OnboardingRecord} from "../domain/onboarding";
import {validateSetupStep} from "../domain/onboarding";
import {locationValidation,LocationError,type LocationValidation} from "../domain/location";
import type {Geocoder} from "./providers";
import type {Repository} from "./repository";
import {hash,session} from "./security";
import {AppError} from "./validation";
/** The added verification endpoint must not create another geocoding abuse allowance. */
export function locationRateOperation(op:string):string {return op==="onboarding-location"?"onboarding-prepare":op;}
export function locationFingerprint(p:Pick<OnboardingDraft["profile"],"address"|"city"|"zip">):string {
 const normalize=(s:string)=>s.trim().replace(/\s+/g," ").toLowerCase();
 return hash(JSON.stringify([1,normalize(p.address),normalize(p.city),p.zip.trim()]));
}
/** Owner-scoped validated facts, never a shared cache of private addresses or provider bodies. */
export async function resolveOnboardingLocation(d:OnboardingDraft,current:OnboardingRecord,geocoder:Geocoder,now:Date):Promise<LocationValidation> {
 validateSetupStep(d,2);const fingerprint=locationFingerprint(d.profile);
 if(current.locationValidation?.fingerprint===fingerprint)return current.locationValidation;
 try{
  const operatingPoint=await geocoder.address(d.profile.address.trim(),{city:d.profile.city.trim(),zip:d.profile.zip.trim()});
  const zipPoint=await geocoder.zip(d.profile.zip.trim());
  try{return locationValidation({version:1,fingerprint,operatingPoint:{...operatingPoint},zipPoint:{...zipPoint},validatedAt:now.toISOString()});}
  catch{throw new LocationError("LOCATION_PROVIDER_RESPONSE","The location service returned invalid coordinates. Please retry later.",502);}
 }catch(error){throw new AppError("Step 3: "+(error instanceof AppError?error.message:"Location verification is temporarily unavailable. Please retry later."),error instanceof AppError?error.status:503);}
}
export async function validateOnboardingLocation(repo:Repository,token:string|undefined,revision:number,geocoder:Geocoder,now:Date){
 const initial=await repo.transaction([],async tx=>{const {account}=await session(tx,token,now);if(!account.onboarding||account.onboarding.completedAt||account.onboarding.revision!==revision)throw new AppError("Setup changed. Reload before continuing.",409);return {accountId:account.id,progress:account.onboarding};});
 if(initial.progress.draft.flowVersion!==2)throw new AppError("Review your saved answers in the six-step setup before continuing");
 const validated=await resolveOnboardingLocation(initial.progress.draft,initial.progress,geocoder,now);
 return repo.transaction(["account:"+initial.accountId],async tx=>{const {account}=await session(tx,token,now),current=account.onboarding!;
  if(current.revision!==revision||current.completedAt)throw new AppError("Setup changed. Reload before continuing.",409);
  const next:OnboardingRecord={...current,revision:current.revision+1,locationValidation:validated,draft:{...current.draft,step:3}};
  account.onboarding=next;await tx.put("accounts",account);return next;
 });
}
