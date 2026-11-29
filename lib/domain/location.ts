import {record,keys} from "./validation";
import {AppError,number,string} from "../core/validation";
export type LocationFailureCode="LOCATION_NOT_FOUND"|"LOCATION_AMBIGUOUS"|"LOCATION_INSUFFICIENT_PRECISION"|"LOCATION_POSTAL_MISMATCH"|"LOCATION_PROVIDER_AUTHORIZATION"|"LOCATION_PROVIDER_UNAVAILABLE"|"LOCATION_PROVIDER_RESPONSE";
export class LocationError extends AppError {
 constructor(public readonly code:LocationFailureCode,message:string,status=422){super(message,status);}
}
export interface LocationValidation {version:1;fingerprint:string;operatingPoint:{latitude:number;longitude:number};zipPoint:{latitude:number;longitude:number};validatedAt:string}
export function locationValidation(input:unknown):LocationValidation {
 const v=record(input);keys(v,["version","fingerprint","operatingPoint","zipPoint","validatedAt"]);
 const point=(input:unknown)=>{const p=record(input);keys(p,["latitude","longitude"]);return {latitude:number(p.latitude,-90,90),longitude:number(p.longitude,-180,180)};};
 if(v.version!==1||typeof v.fingerprint!=="string"||!/^[a-f0-9]{64}$/.test(v.fingerprint))throw new AppError("Invalid location validation");
 const at=string(v.validatedAt,40);if(!Number.isFinite(Date.parse(at)))throw new AppError("Invalid location validation date");
 return {version:1,fingerprint:v.fingerprint,operatingPoint:point(v.operatingPoint),zipPoint:point(v.zipPoint),validatedAt:at};
}
