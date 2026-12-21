import {publicCoverageRadius} from "../domain/public-coverage";
import {isServiceCategory} from "../domain/service-categories";
import { createHash } from "node:crypto";
import type { Business, Offering, Fulfillment } from "./model";
import type { Point } from "./providers";
import { distanceMiles } from "./providers";
import { AppError } from "./validation";
import { safePublicText } from "../domain/website";
import {serviceCardPrice} from "../domain/website-presentation";
import { servicePrice } from "../domain/service-catalog";
export const DIRECTORY_PAGE_SIZE=20, STOREFRONT_SEARCH_MILES=50;
export interface DirectoryRow {
 reviewSummary?:import("../domain/reviews").ReviewSummary;slug:string;name:string;category:string;city:string;zip:string;distance:number|null;
 offerings:{name:string;modes:["SERVICE"];priceLabel:string;quoteRequired:boolean;fulfillments:Fulfillment[]}[];
 matchingServices:number;licensed:boolean;insured:boolean; image?:string; availability?:string; cursor?:string;
}
export interface DirectoryQuery {zipOnly?:boolean;zip?:string;text:string;mode:string;fulfillment:string;point:Point|null;after?:string;licensed?:boolean;insured?:boolean;available?:boolean;now?:Date}
export function searchTerms(text:string):string[][] {
 const groups=[["haircut","haircuts","barber","hairdressing"],["lawn","mowing","gardening","landscaping"],["clean","cleaning","cleaner"],["plumb","plumbing","plumber"],["electric","electrician","electrical"]];
 return [...new Set(text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").split(/\s+/).filter(Boolean))].map(t=>groups.find(g=>g.includes(t))??[t]);
}
export function matchesService(text:string,b:Pick<Business,"name"|"category">,o:Pick<Offering,"name"|"description">){const hay=(b.name+" "+b.category+" "+o.name+" "+o.description).normalize("NFKC").toLowerCase();return searchTerms(text).every(group=>group.some(t=>hay.includes(t)));}
export function queryKey(q:DirectoryQuery){return createHash("sha256").update(JSON.stringify([searchTerms(q.text),q.mode,q.fulfillment,q.point,q.licensed??false,q.insured??false,q.available??false,...(q.zipOnly?[q.zipOnly,q.zip]:[])])).digest("hex").slice(0,24);}
export function directoryCursor(q:DirectoryQuery,rank:number,id:string){return Buffer.from(JSON.stringify({v:1,key:queryKey(q),rank,id})).toString("base64url");}
export function readDirectoryCursor(q:DirectoryQuery):{rank:number;id:string}|null{
 if(!q.after)return null;
 try{if(q.after.length>1000)throw Error();const v:unknown=JSON.parse(Buffer.from(q.after,"base64url").toString());if(!v||typeof v!=="object"||!("v" in v)||v.v!==1||!("key" in v)||v.key!==queryKey(q)||!("rank" in v)||typeof v.rank!=="number"||!Number.isFinite(v.rank)||v.rank<0||!("id" in v)||typeof v.id!=="string"||!v.id||v.id.length>200)throw Error();return {rank:v.rank,id:v.id};}catch{throw new AppError("Search changed or expired. Start a new search.");}
}
export function validateDirectoryQuery(q:DirectoryQuery){const terms=searchTerms(q.text);if(terms.length>12)throw new AppError("Use up to 12 search words");if(q.text.trim()&&!terms.length)throw new AppError("Enter a service or business name");if(q.text.length>120||q.fulfillment&&!['MOBILE','STOREFRONT'].includes(q.fulfillment))throw new AppError("Choose a valid search filter");if(q.point&&(!Number.isFinite(q.point.latitude)||!Number.isFinite(q.point.longitude)||Math.abs(q.point.latitude)>90||Math.abs(q.point.longitude)>180))throw new AppError("Choose a valid location");readDirectoryCursor(q);}
export function directoryRow(b:Business,offerings:Offering[],q:DirectoryQuery,point:Point|null):DirectoryRow|null{
 if(!b.publicGeography||b.status!=="PUBLISHED"||!b.directory||!b.published||!b.modes.includes("SERVICE")||q.mode&&q.mode!=="SERVICE")return null;
 const licensed=b.declarations?.licensed.answer==="YES",insured=b.declarations?.insured.answer==="YES";
 if(q.licensed&&!licensed||q.insured&&!insured)return null;
 point=b.publicGeography.anchor;
 const distance=q.point?distanceMiles(q.point,point):null;
 if(q.point&&distance===null)return null;
 const eligibleDistance=distance,geography=b.publicGeography;
 const matched:DirectoryRow["offerings"]=[];
 for(const o of offerings){if(!o.active||o.businessId!==b.id||!matchesService(q.text,b,o))continue;const c=o.configurations.find(c=>c.mode==="SERVICE");if(!c)continue;
 const fulfillments=c.fulfillments.filter(f=>(f!=="MOBILE"||publicCoverageRadius(geography,o.id)!==undefined)&&(!q.fulfillment||q.fulfillment===f)&&(!q.zipOnly||f!=="STOREFRONT"||geography.zip===q.zip)&&(eligibleDistance===null||eligibleDistance<=(f==="MOBILE"?(publicCoverageRadius(geography,o.id)??-1000)+5:STOREFRONT_SEARCH_MILES)));
 if(!fulfillments.length)continue;
 matched.push({name:safePublicText(o.name,"Service",b.address),modes:["SERVICE"],priceLabel:c.price.kind==="FIXED"||c.price.kind==="ESTIMATED"||c.price.kind==="QUOTE_REQUIRED"?serviceCardPrice(servicePrice(c.price)):"Arrange the service price with the worker",quoteRequired:c.price.kind==="QUOTE_REQUIRED",fulfillments});}
 if(!matched.length)return null;
 return {zip:b.publicGeography.zip,slug:b.slug,name:safePublicText(b.name,"Local business",b.address),category:q.zipOnly?(isServiceCategory(b.category)?b.category:"other"):safePublicText(b.category,"Local services",b.address),city:safePublicText(b.publicGeography.label,"Local area",b.address),distance:distance===null?null:Math.round(distance/5)*5,offerings:matched,matchingServices:matched.length,licensed,insured,...(b.published.logo&&b.published.logoScreening===1?{image:"/media/"+encodeURIComponent(b.published.logo)}: {})};
}
