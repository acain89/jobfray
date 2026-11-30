import {publicCoverageRadius} from "../domain/public-coverage";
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
 if(!b.publicGeography)return "Confirm a public service-area ZIP and coverage for each mobile service. Existing appointments are unchanged.";
 const g=b.publicGeography;
 for(const o of offers.filter(o=>o.active))for(const c of o.configurations.filter(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE"))){const r=publicCoverageRadius(g,o.id);
 if(r===undefined||c.radiusMiles<r+GEOGRAPHY_MARGIN_MILES+GEOGRAPHY_RESERVE_MILES||distanceMiles(b,g.anchor)+r+GEOGRAPHY_MARGIN_MILES>c.radiusMiles)
 return "Public coverage needs review. Choose a smaller public area or another public ZIP, or explicitly review your private travel limit. Travel limits are never increased automatically. Very short travel limits may not support mobile coverage.";
 }
 return null;
}
export function assertGeography(b:Business,offers:Offering[]) {if(geographyProblem(b,offers))throw new AppError("Mobile service is temporarily unavailable while its public service area is reviewed.",503);}
/** Only this public policy determines visible geographic matching. Never consult P or M. */
export function publicAnchor(b:Business):Point|null{return b.publicGeography?.anchor??null;}
export function checkAddress(b:Business,o:Offering,point:Point){const c=o.configurations.find(c=>c.mode==="SERVICE"),g=b.publicGeography,r=publicCoverageRadius(g,o.id);
 if(!g||r===undefined||!c||!c.fulfillments.includes("MOBILE"))throw new AppError("Mobile service is temporarily unavailable.",503);
 if(distanceMiles(point,g.anchor)>r)throw new AppError("This address is outside the published service area. Use another service address or choose a different business.",422);
 // Defense in depth; certified coverage guarantees this for all admitted points.
 if(distanceMiles(point,b)>c.radiusMiles)throw new AppError("Mobile service is temporarily unavailable.",503);
}
