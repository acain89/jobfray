import {EARTH_RADIUS_MILES,type Point} from "./providers";
import { indexedReviewSummaries } from "./review-summary";
import { Prisma, type PrismaClient } from "@prisma/client";
import { AppError } from "./validation";
import { storedDocument } from "./documents";
import type { Allocation, Business,Resource } from "./model";
import { directoryCursor,readDirectoryCursor,searchTerms,directoryRow,validateDirectoryQuery,DIRECTORY_PAGE_SIZE,ZIP_DISCOVERY_ALLOWANCE_MILES,STOREFRONT_SEARCH_MILES } from "./discovery-contract";
import type { DirectoryRow,DirectoryQuery } from "./discovery-contract";
import { nextAvailability } from "./discovery-availability";
export type {DirectoryRow,DirectoryQuery} from "./discovery-contract";
/** Native arithmetic avoids per-service SQL helper call overhead; no private point is projected. */
function eligibilityDistance(point:Point,latitude:Prisma.Sql,longitude:Prisma.Sql):Prisma.Sql{
 const h=Prisma.sql`power(sin(radians(${latitude}-${point.latitude}::float8)/2),2)+cos(radians(${point.latitude}::float8))*cos(radians(${latitude}))*power(sin(radians(${longitude}-${point.longitude}::float8)/2),2)`;
 return Prisma.sql`(${2*EARTH_RADIUS_MILES}::float8*asin(sqrt(least(1::float8,greatest(0::float8,${h})))))`;
}
/** Indexed relational candidates; private documents stay on the server and are explicitly projected below. */
export async function indexedDirectory(client:PrismaClient,q:DirectoryQuery):Promise<DirectoryRow[]>{
 validateDirectoryQuery(q);if(q.mode&&q.mode!=="SERVICE")return [];
 const budget={remaining:6000};let cursor=readDirectoryCursor(q);const results:DirectoryRow[]=[],p=q.point,reviewIds=new Map<string,string>();
 const finish=async()=>{const sums=await indexedReviewSummaries(client,[...reviewIds.values()]);return results.map(r=>({...r,reviewSummary:sums[reviewIds.get(r.slug)!]??{count:0,average:null}}));};
 const rank=p?Prisma.sql`public.jf_miles(${p.latitude}::float8,${p.longitude}::float8,d.latitude,d.longitude)`:Prisma.sql`0::float8`;
 const eligibility=p?eligibilityDistance(p,Prisma.sql`d.latitude`,Prisma.sql`d.longitude`):Prisma.sql`0::float8`;
 const mobileEligibility=p?eligibilityDistance(p,Prisma.sql`(b.document->>'latitude')::float8`,Prisma.sql`(b.document->>'longitude')::float8`):Prisma.sql`0::float8`;
 // Public ZIP anchors rank results; they must never independently exclude an operationally nearby business.
 const geographic=p?Prisma.sql`AND d.latitude IS NOT NULL AND d.longitude IS NOT NULL`:Prisma.empty;
 const order=p?Prisma.sql`public.jf_earth(d.latitude,d.longitude) OPERATOR(public.<->) public.jf_earth(${p.latitude}::float8,${p.longitude}::float8),d.id`:Prisma.sql`d.id`;
 const terms=searchTerms(q.text).map(group=>Prisma.sql`(${Prisma.join(group.map(term=>Prisma.sql`position(${term} IN lower(normalize(d.name||' '||d.category||' '||(o->>'name')||' '||(o->>'description'),NFKC)))>0`)," OR ")})`);
 const text=terms.length?Prisma.sql`AND ${Prisma.join(terms," AND ")}`:Prisma.empty;
 for(let batch=0;batch<5;batch++){
 const after=cursor?Prisma.sql`AND (${rank},d.id)>(${cursor.rank}::float8,${cursor.id})`:Prisma.empty;
 const candidates=await client.$queryRaw<{id:string;rank:number;latitude:number|null;longitude:number|null;business:unknown;offers:unknown[]}[]>(Prisma.sql`
 WITH directory_candidates AS MATERIALIZED (
 SELECT id,latitude,longitude,name,category FROM "JfDirectoryBusiness"
 UNION ALL
 SELECT legacy.id,(legacy.document->'publicGeography'->'anchor'->>'latitude')::float8,(legacy.document->'publicGeography'->'anchor'->>'longitude')::float8,legacy.document->>'name',legacy.document->>'category'
 FROM "JfBusiness" legacy WHERE legacy.status='PUBLISHED' AND legacy.document->'publicGeography'->>'version'='2'
 AND NOT EXISTS(SELECT 1 FROM "JfDirectoryBusiness" present WHERE present.id=legacy.id)

 )
 SELECT d.id,${rank} AS rank,d.latitude,d.longitude,b.document AS business,matched.offers
 FROM directory_candidates d JOIN "JfBusiness" b ON b.id=d.id AND b.status='PUBLISHED'
 JOIN "JfAccount" owner ON owner.id=b."ownerId" AND owner.document->>'verifiedAt' IS NOT NULL AND owner.document->>'deletedAt' IS NULL
 CROSS JOIN LATERAL(SELECT jsonb_agg(item.document) offers FROM "JfOffering" item
 CROSS JOIN LATERAL(SELECT item.document AS o) shape
 WHERE item."businessId"=d.id AND (o->>'active')::boolean ${text}
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(o->'configurations') c WHERE c->>'mode'='SERVICE'
 AND EXISTS(SELECT 1 FROM jsonb_array_elements_text(c->'fulfillments') f WHERE (${q.fulfillment}='' OR f=${q.fulfillment}) AND (f<>'MOBILE' OR (c->>'radiusMiles')::float8>0)
 AND (${!q.zipOnly} OR f<>'STOREFRONT' OR b.document->'publicGeography'->>'zip'=${q.zip??''}) AND (${!p} OR CASE f WHEN 'MOBILE' THEN ${mobileEligibility}<=(c->>'radiusMiles')::float8+${ZIP_DISCOVERY_ALLOWANCE_MILES} ELSE ${eligibility}<=${STOREFRONT_SEARCH_MILES} END)))) matched
 WHERE b.document->'modes' ? 'SERVICE' AND b.document->'published' IS NOT NULL AND b.document->'published'<>'null'::jsonb AND b.document->'publicGeography'->>'version'='2' AND d.latitude=(b.document->'publicGeography'->'anchor'->>'latitude')::float8 AND d.longitude=(b.document->'publicGeography'->'anchor'->>'longitude')::float8 AND matched.offers IS NOT NULL ${geographic} ${after}
 AND (${!q.licensed} OR b.document->'declarations'->'licensed'->>'answer'='YES')
 AND (${!q.insured} OR b.document->'declarations'->'insured'->>'answer'='YES')
 ORDER BY ${order} LIMIT 40`);
 if(!candidates.length)break;
 const ids=candidates.map(c=>c.id),offers=candidates.flatMap(c=>c.offers.map(o=>storedDocument("offerings",o))),resourceIds=[...new Set([...offers.flatMap(o=>o.resourceId?[o.resourceId]:[]),...candidates.flatMap(c=>{const b=storedDocument("businesses",c.business);return b.schedulingResourceId?[b.schedulingResourceId]:[];})])];
 let resources:Resource[]=[];const allocations:Allocation[]=[],serviceIds=new Set<string>(),sharedIds=ids;
 if(resourceIds.length&&!q.zipOnly){
 const rs=await client.$queryRaw<{document:unknown}[]>(Prisma.sql`SELECT document FROM "JfResource" WHERE "businessId" IN (${Prisma.join(ids)}) AND (id IN (${Prisma.join(resourceIds)}) OR id IN (SELECT DISTINCT ON ("businessId") id FROM "JfResource" WHERE "businessId" IN (${Prisma.join(ids)}) ORDER BY "businessId",id))`);resources=rs.map(r=>storedDocument("resources",r.document));
 const now=q.now??new Date(),from=new Date(now.getTime()-86400000).toISOString(),to=new Date(now.getTime()+16*86400000).toISOString();
 for(const table of ["JfAllocation","JfAppointmentSlot"] as const){const rows=await client.$queryRaw<{document:unknown;mode:string}[]>(Prisma.sql`SELECT a.document,r.mode FROM ${Prisma.raw('"'+table+'"')} a JOIN "JfRequest" r ON r.id=a."requestId" AND r."businessId"=a."businessId" WHERE a."businessId" IN (${Prisma.join(ids)}) AND (a."resourceId" IN (${Prisma.join(resourceIds)}) ${sharedIds.length?Prisma.sql`OR (r.mode='SERVICE' AND a."businessId" IN (${Prisma.join(sharedIds)}))`:Prisma.empty}) AND a.status IN ('HELD','CONFIRMED') AND a."end">${from}::timestamptz AND a.start<${to}::timestamptz LIMIT 10001`);for(const row of rows)if(row.mode==="SERVICE"){const value=row.document as {requestId:string};serviceIds.add(value.requestId);}if(rows.length>10000)throw new AppError("Availability is temporarily unavailable. Refine your search.",503);allocations.push(...rows.map(r=>storedDocument(table==="JfAllocation"?"allocations":"appointmentSlots",r.document)));}}
 for(const candidate of candidates){cursor={rank:candidate.rank,id:candidate.id};const b:Business=storedDocument("businesses",candidate.business),os=offers.filter(o=>o.businessId===b.id),row=directoryRow(b,os,q,candidate.latitude===null||candidate.longitude===null?null:{latitude:candidate.latitude,longitude:candidate.longitude});if(!row)continue;
 const availability=q.zipOnly?undefined:nextAvailability(b,os,resources,allocations,row,q,budget,serviceIds);if(q.available&&!availability)continue;if(availability)row.availability=availability;if(!q.zipOnly)row.offerings=row.offerings.slice(0,3);
 row.cursor=directoryCursor(q,candidate.rank,candidate.id);results.push(row);reviewIds.set(row.slug,b.id);if(results.length===DIRECTORY_PAGE_SIZE)return finish();
 }
 if(candidates.length<40)break;
 if(batch===4)throw new AppError("No available matches in this search batch. Try a more specific service or remove the availability filter.",503);
 }
 // Cursor is bound to all search criteria; it never contains private coordinates or contact details.
 return finish();
}
