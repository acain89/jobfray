import type {Business, Offering, ModeConfig} from "./model";
import type {Point} from "./providers";
import {distanceMiles} from "./providers";
import {AppError, number, string} from "./validation";
import {record,keys} from "../domain/validation";
export type PublicConfiguration = {[M in ModeConfig["mode"]]:Omit<Extract<ModeConfig,{mode:M}>,"radiusMiles"> & {publicCoverageRadiusMiles:number|null}}[ModeConfig["mode"]];
export interface PublicGeography {version:2;revision:string;zip:string;label:string;anchor:Point;confirmedAt:string;coverage:Record<string,number>}
export const GEOGRAPHY_RESERVE_MILES=1, GEOGRAPHY_MARGIN_MILES=0.01;
export function publicGeography(input:unknown):PublicGeography {
 const v=record(input);keys(v,["version","revision","zip","label","anchor","confirmedAt","coverage"]);
 if(v.version!==2||typeof v.zip!=="string"||!/^\d{5}$/.test(v.zip)||typeof v.confirmedAt!=="string"||!Number.isFinite(Date.parse(v.confirmedAt)))throw new AppError("Review your public service area",409);
 const a=record(v.anchor);keys(a,["latitude","longitude"]);const coverage:Record<string,number>=Object.fromEntries(Object.entries(record(v.coverage)).map(([id,r]):[string,number]=>{string(id,100);return [id,number(r,0.01,500)];}));
 return {version:2,revision:string(v.revision,100),zip:v.zip,label:string(v.label,120),anchor:{latitude:number(a.latitude,-90,90),longitude:number(a.longitude,-180,180)},confirmedAt:v.confirmedAt,coverage};
}
export function geographyProblem(b:Business,offers:Offering[]):string|null {
 if(!b.publicGeography)return "Your service location needs review.";
 for(const o of offers.filter(o=>o.active))for(const c of o.configurations)if(c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE")&&(!Number.isFinite(c.radiusMiles)||c.radiusMiles<=0||c.radiusMiles>500))return "Your travel radius needs review.";
 return null;
}
export function assertGeography(b:Business,offers:Offering[]){if(geographyProblem(b,offers))throw new AppError("Mobile service is temporarily unavailable.",503);}
/** A ZIP anchor is public presentation only, never the operational eligibility center. */
export function publicAnchor(b:Business):Point|null{return b.publicGeography?.anchor??null;}
export function checkAddress(b:Business,o:Offering,point:Point){
 const c=o.configurations.find(c=>c.mode==="SERVICE");
 if(!b.publicGeography||!c||!c.fulfillments.includes("MOBILE")||!Number.isFinite(c.radiusMiles)||c.radiusMiles<=0)throw new AppError("Mobile service is temporarily unavailable.",503);
 if(![point.latitude,point.longitude,b.latitude,b.longitude].every(Number.isFinite)||Math.abs(point.latitude)>90||Math.abs(point.longitude)>180||Math.abs(b.latitude)>90||Math.abs(b.longitude)>180)throw new AppError("Mobile service is temporarily unavailable.",503);
 if(distanceMiles(point,b)>c.radiusMiles+1e-8)throw new AppError("This service is not available at that address. Choose another business or service address.",422);
}
