import {administratorAllowed} from "./administrator-identity";
import {assertGeographyWritesAllowed} from "./geography-rollout";
import {publishedBusiness} from "./public-site-eligibility";
import {simplifiedServiceHours} from "./time";
import {publicCoverageRadius} from "../domain/public-coverage";
import {isServiceCategory,serviceCategory} from "../domain/service-categories";
import { publicAnchor, geographyProblem } from "./public-geography";
import { reviewSummaries,publicReviewItems } from "./reviews";
import { nextAvailability } from "./discovery-availability";
import { directoryRow,directoryCursor,readDirectoryCursor,validateDirectoryQuery,DIRECTORY_PAGE_SIZE,type DirectoryRow } from "./discovery-contract";
import { appointmentView } from "./appointments";
import { safeWebsiteContent, availableSlug, hostSlug, publicText, safePublicText } from "../domain/website";
import { preparationInput } from "../domain/onboarding";
import { declarationChoice, declarations, confirmDeclarations, publicDeclarations } from "../domain/declarations";
import { servicePrice } from "../domain/service-catalog";
import { randomUUID } from "node:crypto";
import type { Repository, Transaction } from "./repository";
import type { Business, Offering, Resource } from "./model";
import { EMPTY_CONTENT } from "./model";
import { AppError, configuration, content, hours, offering, profile, string, whole, number } from "./validation";
import { audit, hash, ownerScope, session } from "./security";
import { record, keys } from "../domain/validation";
import type { Geocoder, Point } from "./providers";
import { distanceMiles } from "./providers";
export async function tenantRecord<K extends "offerings" | "resources" | "requests" | "media">(tx: Transaction, table: K, id: string, businessId: string) {
    if(table==="media")await (await import("./retention-policy")).assertMediaAttachable(tx,id);
    const row = (await tx.find(table, { id, businessId } as Partial<import("./model").Tables[K]>))[0];
    if (!row || row.businessId !== businessId)
        throw new AppError("Record not found", 404);
    return row;
}
export async function saveProfile(repo: Repository, rawSession: string | undefined, input: unknown, now: Date, discoveryPoint?: Point) {
    const data = profile(input);
    const prior=await ownerBusiness(repo,rawSession,now);
    if(!prior||["address","city","zip"].some(key=>data[key as keyof typeof data]!==prior[key as keyof typeof data]))assertGeographyWritesAllowed();
    if (discoveryPoint) {
        number(discoveryPoint.latitude, -90, 90);
        number(discoveryPoint.longitude, -180, 180);
    }
    const hint=prior,identity=await repo.transaction([],async tx=>(await session(tx,rawSession,now)).account.id);
    return repo.transaction(["account:"+identity,...(hint?["tenant:"+hint.id]:[]),"business-slug:" + data.slug, "owner-session:" + rawSession?.slice(0, 8)], async (tx) => {
        const { account } = await session(tx, rawSession, now), existing = (await tx.find("businesses", { ownerId: account.id }))[0];
        if(!existing||["address","city","zip","latitude","longitude"].some(key=>data[key as keyof typeof data]!==existing[key as keyof typeof data]))assertGeographyWritesAllowed();
        if(existing?.published && existing.slug!==data.slug)throw new AppError("Your published website address cannot be changed",409);
        if(existing?.slug!==data.slug)availableSlug(data.slug);
        for(const text of [data.name,data.category,data.description,data.city])publicText(text,data.address);
        const duplicate = (await tx.find("businesses", { slug: data.slug }))[0];
        if (duplicate && duplicate.id !== existing?.id)
            throw new AppError("That business slug is already in use", 409);
        if (data.modes.some(m => m !== "SERVICE" && !existing?.modes.includes(m))) throw new AppError("Only service businesses can be created; retired modes cannot be added");
        if(!existing || existing.workerOnboardingVersion===2)data.addressPublic=false;
        const row: Business = existing ? { ...existing, ...data, revision: existing.revision + 1 } : { ...data, workerOnboardingVersion:2, id: randomUUID(), ownerId: account.id, status: "DRAFT", revision: 1, draft: structuredClone(EMPTY_CONTENT), published: null, pushEnabled: false, suspensionReason: null };
        if(existing){row.draft={...existing.draft,description:data.description};if(row.status==="PUBLISHED")row.published=structuredClone(row.draft);}
        if (discoveryPoint)
            row.discoveryPoint = discoveryPoint;
        else if (existing?.zip !== data.zip)
            delete row.discoveryPoint;
        if(existing?.publicGeography&&(existing.latitude!==row.latitude||existing.longitude!==row.longitude)){assertGeographyWritesAllowed();const problem=geographyProblem(row,await businessOfferings(tx,row.id));if(problem)throw new AppError(problem,409);row.publicGeography={...existing.publicGeography,coverage:{},revision:randomUUID()};}
        await tx.put("businesses", row);
        await audit(tx, row.id, "BUSINESS_SAVED", account.id, now);
        return row;
    });
}
/** Minimal authenticated profile read for QR/readiness operations; never loads customer history. */
export async function ownerBusiness(repo: Repository, rawSession: string | undefined, now: Date): Promise<Business | null> {
    return repo.transaction([], async (tx) => { const { account } = await session(tx, rawSession, now); return (await tx.find("businesses", { ownerId: account.id }))[0] ?? null; });
}
export async function saveServiceCategory(repo:Repository,token:string|undefined,businessId:string,value:unknown,now:Date){
 const category=serviceCategory(value);return repo.transaction(["tenant:"+businessId],async tx=>{const scope=await ownerScope(tx,token,businessId,now),business=(await tx.get("businesses",businessId))!;if(business.category!==category){await tx.put("businesses",{...business,category,revision:business.revision+1});await audit(tx,businessId,"SERVICE_CATEGORY_CHANGED",scope.accountId,now);}return {saved:true,category};});
}
/** Paginate storage reads rather than imposing a service-count ceiling on owners. */
export async function businessOfferings(tx: Transaction, businessId: string): Promise<Offering[]> {
    const rows: Offering[] = []; let afterId: string | undefined;
    while (true) {
        const page = await tx.find("offerings", { businessId }, { limit: 100, ...(afterId ? { afterId } : {}) });
        rows.push(...page); if (page.length < 100) return rows;
        afterId = page.at(-1)!.id;
    }
}
export async function workspace(repo: Repository, rawSession: string | undefined, now: Date, afterId?: string, includeHistory=true) {
    return repo.transaction([], async (tx) => {
        const { account } = await session(tx, rawSession, now), business = (await tx.find("businesses", { ownerId: account.id }))[0] ?? null;
        const cursor = business && afterId ? await tenantRecord(tx, "requests", afterId, business.id) : null;
        if (cursor && !cursor.confirmedAt)
            throw new AppError("Invalid history cursor");
        const requests = business && includeHistory ? await tx.find("requests", { businessId: business.id }, { limit: 100, afterId, orderBy: "createdAt", ...(cursor ? { afterValue: cursor.createdAt } : {}), ranges: [{ field: "confirmedAt", operator: "notNull" }] }) : [];
        const snapshots = business && requests.length ? await tx.find("snapshots", { businessId: business.id }, { oneOf: { field: "requestId", values: requests.map(r => r.id) }, limit: 100 }) : [];
        return { asOf: now.toISOString(), account: { id: account.id, email: account.email, ...(account.onboarding ? { onboarding: account.onboarding } : {}) }, business, offerings: business ? await businessOfferings(tx, business.id) : [], resources: business ? await tx.find("resources", { businessId: business.id }) : [], requests:await Promise.all(requests.map(async r=>({...r,appointment:await appointmentView(tx,r)}))), snapshots, historyCursor: afterId ?? null, historyLimited: requests.length === 100, nextCursor: requests.length === 100 ? requests.at(-1)!.id : null };
    });
}
export async function saveResource(repo: Repository, token: string | undefined, businessId: string, id: string | null, input: unknown, now: Date) {
    const v = record(input);
    keys(v, ["name", "capacity", "hours", "businessHours"]);
    return repo.transaction(["tenant:" + businessId], async (tx) => {
        const scope = await ownerScope(tx, token, businessId, now);
        if (id){const old=await tenantRecord(tx,"resources",id,businessId);if((old.hours.appointments||old.hours.startIntervalMinutes!==undefined)&&!hours(v.hours).appointments&&hours(v.hours).startIntervalMinutes===undefined)throw new AppError("Keep the generated appointment schedule when editing availability.",409);}
        const row: Resource = { id: id ?? randomUUID(), businessId, name: string(v.name, 100), capacity: whole(v.capacity, 1, 10000), hours: hours(v.hours) };
        // Capacity edits are prospective. Existing holds/confirmed obligations retain their units;
        // new checkout capacity checks reject additional overlapping work until occupancy permits.
        // Existing confirmed/held allocations are never rewritten or removed by calendar/capacity edits.
        if(v.businessHours!==undefined){const business=(await tx.get("businesses",businessId))!,opening=hours(v.businessHours);if(!Object.values(opening.weekly).some(w=>w.length))throw new AppError("Configure business hours before accepting new appointments.");business.storefrontHours=opening;business.revision++;await tx.put("businesses",business);}
        await tx.put("resources", row);
        const shared=(await tx.get("businesses",businessId))!;
        if(shared.schedulingResourceId===row.id&&row.hours.appointments){for(const service of await businessOfferings(tx,businessId))if(service.active&&service.configurations.every(c=>c.mode==="SERVICE")&&service.configurations.some(c=>c.mode==="SERVICE"&&c.noticeMinutes!==row.hours.appointments!.noticeMinutes))await tx.put("offerings",{...service,configurations:service.configurations.map(c=>c.mode==="SERVICE"?{...c,noticeMinutes:row.hours.appointments!.noticeMinutes}:c)});}
        await audit(tx, businessId, "CAPACITY_SETTINGS_SAVED", scope.accountId, now);
        return row;
    });
}
/** Canonical, geography-only comparison; PostgreSQL JSONB key order must not invalidate proofs. */
function geographicConfiguration(item:Offering|null){return JSON.stringify(item?{active:item.active,configurations:item.configurations.filter(c=>c.mode==="SERVICE").map(c=>({fulfillments:[...c.fulfillments].sort(),radiusMiles:c.fulfillments.includes("MOBILE")?c.radiusMiles:null}))}:null);}
export async function saveOffering(repo: Repository, token: string | undefined, businessId: string, id: string | null, input: unknown, now: Date) {
    const data = offering(input, businessId, id ?? randomUUID());
    publicText(data.name);
    return repo.transaction(["tenant:" + businessId], async (tx) => {
        const scope = await ownerScope(tx, token, businessId, now), business = (await tx.get("businesses", businessId))!;
        publicText(data.name,business.address);
        const previous = id ? await tenantRecord(tx, "offerings", id, businessId) : null;
        if(previous&&!(typeof input==="object"&&input!==null&&"description" in input))data.description=previous.description;else publicText(data.description,business.address);
        if(business.schedulingResourceId&&data.configurations.some(c=>c.mode==="SERVICE")){
         if(data.resourceId!==business.schedulingResourceId)throw new AppError("Use your business appointment schedule for this service");
        }
        if(business.schedulingResourceId&&business.maximumTravelMiles===undefined){const mobile=data.configurations.find(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE"));if(mobile){const other=await businessOfferings(tx,businessId);if(!other.some(o=>o.id!==data.id&&o.active&&o.configurations.some(c=>c.fulfillments.includes("MOBILE")))){business.maximumTravelMiles=mobile.radiusMiles;await tx.put("businesses",business);}}}
        if(business.maximumTravelMiles!==undefined&&data.configurations.some(c=>c.fulfillments.includes("MOBILE")&&c.radiusMiles!==business.maximumTravelMiles))throw new AppError("Use your confirmed business travel radius");
        const retired = data.configurations.some(c => c.mode !== "SERVICE");
        if (previous?.configurations.some(c => c.mode !== "SERVICE") && !retired) throw new AppError("Historical retired configurations must be retained; create a separate service instead");
        if (retired) {
            if (!previous || JSON.stringify(data.configurations.filter(c => c.mode !== "SERVICE")) !== JSON.stringify(previous.configurations.map(configuration).filter(c => c.mode !== "SERVICE")) || data.resourceId !== previous.resourceId || !previous.active && data.active)
                throw new AppError("Retired offering configurations cannot be created, changed or reactivated");
            for (const c of data.configurations.filter(c => c.mode === "SERVICE")) if (JSON.stringify(c) !== JSON.stringify(previous.configurations.filter(old => old.mode === "SERVICE").map(configuration)[0])) servicePrice(c.price);
        } else {
            if (data.configurations.length !== 1) throw new AppError("Choose exactly one service pricing type");
            servicePrice(data.configurations[0]!.price);
            data.catalogVersion = 2;
        }

        if (data.configurations.some(c => !business.modes.includes(c.mode) && !previous?.configurations.some(old => old.mode === c.mode)))
            throw new AppError("Enable the business mode before adding it to an offering");
        if (data.resourceId)
            await tenantRecord(tx, "resources", data.resourceId, businessId);
        for (const image of data.photos) {
            const media = await tenantRecord(tx, "media", image, businessId);
            if (media.kind !== "BUSINESS")
                throw new AppError("Invalid offering photo");
        }
        if(business.publicGeography&&geographicConfiguration(previous)!==geographicConfiguration(data)){
            assertGeographyWritesAllowed();
            const all=(await businessOfferings(tx,businessId)).filter(o=>o.id!==data.id);all.push(data);
            if(publicCoverageRadius(business.publicGeography,data.id)!==undefined){const problem=geographyProblem(business,all);if(problem)throw new AppError(problem,409);}
            business.publicGeography={...business.publicGeography,coverage:{},revision:randomUUID()};await tx.put("businesses",business);
        }
        await tx.put("offerings", data);
        await audit(tx, businessId, "OFFERING_SAVED", scope.accountId, now);
        return data;
    });
}
export async function autosave(repo: Repository, token: string | undefined, businessId: string, revision: number, input: unknown, now: Date, design = true) {
    const draft = content(input);
    for(const text of [draft.description])publicText(text);
    return repo.transaction(["tenant:" + businessId], async (tx) => {
        await ownerScope(tx, token, businessId, now);
        const business = (await tx.get("businesses", businessId))!;
        for(const text of [draft.description])publicText(text,business.address);
        if (business.revision !== revision)
            throw new AppError("The website changed in another tab. Reload before saving.", 409);
        for (const image of [...draft.gallery,...(draft.logo?[draft.logo]:[])]) {
            const media = await tenantRecord(tx, "media", image, businessId);
            if (media.kind !== "BUSINESS")
                throw new AppError("Invalid business image");
        }
        if(draft.logo){const media=await tenantRecord(tx,"media",draft.logo,businessId);if(media.logoScreening?.version===1)draft.logoScreening=1;else {delete draft.logoScreening;if(draft.logo!==business.draft.logo)throw new AppError("Upload your logo again so it can be checked before publication.");}}else delete draft.logoScreening;
        if (!design)
            draft.theme = business.draft.theme;
        draft.gallery = business.draft.gallery;
        draft.testimonials = business.draft.testimonials;
        business.draft = draft;
        business.description = draft.description;
        if(business.status==="PUBLISHED")business.published=structuredClone(draft);
        business.revision++;
        await tx.put("businesses", business);
        return { revision: business.revision };
    });
}
export async function saveWorkerDetails(repo:Repository,token:string|undefined,businessId:string,input:unknown,now:Date) {
 const v=record(input);keys(v,["workerName","licensed","insured"]);
 return repo.transaction(["tenant:"+businessId],async tx=>{const scope=await ownerScope(tx,token,businessId,now),b=(await tx.get("businesses",businessId))!;
 const name=string(v.workerName===undefined?b.workerName:v.workerName,120),licensed=declarationChoice(v.licensed===undefined?b.declarations?.licensed.answer:v.licensed),insured=declarationChoice(v.insured===undefined?b.declarations?.insured.answer:v.insured);
 b.workerName=name;b.declarations=confirmDeclarations(licensed,insured,now,b.declarations);b.revision++;await tx.put("businesses",b);await audit(tx,b.id,"WORKER_DECLARATIONS_CONFIRMED",scope.accountId,now);return {workerName:b.workerName,declarations:b.declarations};});
}
export async function readiness(tx: Transaction, business: Business): Promise<string[]> {
    const errors: string[] = [];
    try{for(const text of [business.name,business.category,business.city,business.description,business.draft.description])publicText(text,business.address);}catch{errors.push("Remove contact details, addresses, links or HTML from public website text.");}
    if(business.workerOnboardingVersion===2){
        if(!business.workerName?.trim())errors.push("Add your private worker name.");
        try{declarations(business.declarations);}catch{errors.push("Confirm licensing and insurance separately before publishing.");}
        const owner=await tx.get("accounts",business.ownerId),progress=owner?.onboarding;
        if(progress?.businessId===business.id&&!progress.completedAt&&progress.preparedInputHash!==hash(preparationInput(progress.draft)))errors.push("Prepare the latest saved services and availability before publishing.");
        if(business.addressPublic)errors.push("Your operating address must remain private.");
    }
    if(!isServiceCategory(business.category))errors.push("Choose a service type before publishing.");
    if (!business.name || !business.category || !business.phone || !business.email || !business.address || !business.zip)
        errors.push("Complete your business information and location.");

    if(!business.storefrontHours||!Object.values(business.storefrontHours.weekly).some(w=>w.length))errors.push("Configure business hours before accepting new appointments.");
    if (!business.modes.length)
        errors.push("Enable at least one business mode.");
    const offerings = (await businessOfferings(tx, business.id)).filter(o => o.active && o.configurations.some(c => business.modes.includes(c.mode)));
    if (!offerings.length)
        errors.push("Add at least one active offering in an enabled mode.");
    const geographyError=geographyProblem(business,offerings);if(geographyError)errors.push(geographyError);
    const resources = new Map((await tx.find("resources", { businessId: business.id })).map(resource => [resource.id, resource]));
    for (const item of offerings) {
        try{publicText(item.name,business.address);}catch{errors.push("Remove contact details or links from service text.");}
        if (item.configurations.some(c => c.mode !== "QUOTE" && business.modes.includes(c.mode))) {
            const resource = item.resourceId ? resources.get(item.resourceId) : null;
            if (!resource || !Object.values(resource.hours.weekly).some(w => w.length))
                errors.push(`Configure operating hours for ${item.name}.`);
        }
    }
    if (business.status === "SUSPENDED")
        errors.push("This business is suspended. Contact platform administration.");
    return errors;
}
export async function publish(repo: Repository, token: string | undefined, businessId: string, now: Date) {
    return repo.transaction(["tenant:" + businessId], async (tx) => {
        const scope = await ownerScope(tx, token, businessId, now), business = (await tx.get("businesses", businessId))!, errors = await readiness(tx, business);
        if (errors.length)
            throw new AppError(errors.join(" "));
        business.status = "PUBLISHED";
        business.directory = true;
        business.published = structuredClone(business.draft);
        business.revision++;
        await tx.put("businesses", business);
        await audit(tx, businessId, "WEBSITE_PUBLISHED", scope.accountId, now);
        return { published: true };
    });
}
export async function unpublish(repo: Repository, token: string | undefined, businessId: string, now: Date) {
    return repo.transaction(["tenant:" + businessId], async (tx) => {
        const scope = await ownerScope(tx, token, businessId, now), b = (await tx.get("businesses", businessId))!;
        if (b.status !== "SUSPENDED")
            b.status = "DRAFT";
        await tx.put("businesses", b);
        await audit(tx, businessId, "WEBSITE_UNPUBLISHED", scope.accountId, now);
        return { unpublished: true };
    });
}
export async function suspend(repo: Repository, token: string | undefined, businessId: string, reason: string, admins: readonly string[], now: Date) {
    return repo.transaction(["tenant:" + businessId], async (tx) => {
        const { account } = await session(tx, token, now);
        if (!administratorAllowed(account,admins))
            throw new AppError("Forbidden", 403);
        const b = await tx.get("businesses", businessId);
        if (!b)
            throw new AppError("Business not found", 404);
        b.status = "SUSPENDED";
        b.suspensionReason = string(reason, 300);
        await tx.put("businesses", b);
        await audit(tx, businessId, "BUSINESS_SUSPENDED", account.id, now);
        return { suspended: true };
    });
}
/** Dedicated public DTO: no private operational radius field. */
export function publicOffering(o:Offering,b:Business){const configurations=o.configurations.filter(c=>c.mode==="SERVICE"&&b.modes.includes(c.mode)).map(c=>{const {radiusMiles,...publicFields}=c;void radiusMiles;return {...publicFields,publicCoverageRadiusMiles:null,fulfillments:c.fulfillments.filter(f=>f!=="MOBILE"||!!b.publicGeography)};}).filter(c=>c.fulfillments.length);return {id:o.id,name:safePublicText(o.name,"Service",b.address),description:safePublicText(o.description,"",b.address),photos:o.photos,configurations};}

export function publicBusiness(b: Business, offerings: Offering[]) {
 const safe=(value:string,fallback:string)=>safePublicText(value,fallback,b.address);
 const content=safeWebsiteContent(b.published!,b.address);
 return {...(offerings.some(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("STOREFRONT")))&&b.storefrontHours?{storefrontHours:b.storefrontHours}:{}),serviceAreaZip:b.publicGeography?.zip??"",id:b.id,slug:b.slug,name:safe(b.name,"Local business"),category:safe(b.category,"Local services"),city:safe(b.publicGeography?.label??"Local area","Local area"),timeZone:b.timeZone,address:null,locationLabel:b.publicGeography?safe(b.publicGeography.label,"Local area"):"Public service area awaiting review",selfReported:publicDeclarations(b.declarations),content,offerings:offerings.filter(o=>o.active).map(o=>publicOffering(o,b)).filter(o=>o.configurations.length)};
}
/** Public/preview photo IDs are projected only from accepted business-owned image records. */
async function publicServiceOfferings(tx:Transaction,b:Business,offerings:Offering[]){
 const images=await tx.find("media",{businessId:b.id,kind:"BUSINESS"},{limit:100});
 const ids=new Set(offerings.flatMap(o=>o.photos)),candidates=images.filter(m=>ids.has(m.id));
 const jobs=candidates.length?await tx.find("operations",{businessId:b.id,kind:"MEDIA_DELETE"},{limit:200,oneOf:{field:"id",values:candidates.flatMap(m=>["media-delete:"+m.id,"media-orphan:"+m.id])}}):[];
 const fenced=new Set(jobs.filter(j=>j.payload.deletionCommitted===true).map(j=>String(j.payload.mediaId??j.id.slice(j.id.indexOf(":")+1))));
 const allowed=new Set(candidates.filter(m=>m.ownerId===b.ownerId&&m.contentType==="image/webp"&&(!m.expiresAt||Date.parse(m.expiresAt)>Date.now())&&!fenced.has(m.id)&&(Boolean(m.storage)||Boolean(m.bytes))).map(m=>m.id));
 return offerings.map(o=>({...o,photos:o.photos.filter(id=>allowed.has(id))}));
}
export async function publishedSite(repo: Repository, slug: string) {
    const site=await repo.transaction([], async (tx) => {
        const b = await publishedBusiness(tx,slug);
        if (!b?.published)
            return null;
        return {site:publicBusiness(b, await publicServiceOfferings(tx,b,await businessOfferings(tx,b.id))),privateAddress:b.address};
    });
    if(!site)return null;return {...site.site,reviewSummary:(await reviewSummaries(repo,[site.site.id]))[site.site.id]??{count:0,average:null},reviews:await publicReviewItems(repo,site.site.id,site.privateAddress)};
}
export async function directory(repo:Repository,query:{zipOnly?:boolean;text:string;mode:string;fulfillment:string;zip:string;point?:Point;after?:string;licensed?:boolean;insured?:boolean;available?:boolean;now?:Date},geocoder:Geocoder){
 if(query.zipOnly&&!query.zip)throw new AppError("Enter a five-digit ZIP code.");
 if(query.zip&&!/^\d{5}$/.test(query.zip))throw new AppError("Enter a valid five-digit ZIP code");
 const sourcePoint=query.point??(query.zip?await geocoder.zip(query.zip):null);if(sourcePoint&&(!Number.isFinite(sourcePoint.latitude)||!Number.isFinite(sourcePoint.longitude)||Math.abs(sourcePoint.latitude)>90||Math.abs(sourcePoint.longitude)>180))throw new AppError("Choose a valid location");const point=sourcePoint?{latitude:Math.round(sourcePoint.latitude*100)/100,longitude:Math.round(sourcePoint.longitude*100)/100}:null,q={...query,...(query.zipOnly?{text:"",fulfillment:"",licensed:false,insured:false,available:false}:{}),point};validateDirectoryQuery(q);
 if(repo.searchDirectory)return repo.searchDirectory(q);
 const budget={remaining:6000},cursor=readDirectoryCursor(q),result:{rank:number;id:string;row:DirectoryRow}[]=[];let afterId:string|undefined;
 // Only the isolated file/memory adapters use this bounded-page fallback. Production uses indexed SQL.
 while(true){const page=await repo.transaction([],async tx=>{
 const businesses=await tx.find("businesses",{status:"PUBLISHED"},{limit:100,afterId}),ids=businesses.map(b=>b.id);if(!ids.length)return {businesses,offerings:[],resources:[],allocations:[],serviceIds:new Set<string>()};
 const oneOf={field:"businessId",values:ids},offerings=await tx.find("offerings",{active:true},{oneOf});if(q.zipOnly)return {businesses,offerings,resources:[],allocations:[],serviceIds:new Set<string>()};const resources=await tx.find("resources",{},{oneOf}),allocations=[...await tx.find("allocations",{},{oneOf}),...await tx.find("appointmentSlots",{},{oneOf})];const foreign=allocations.filter(a=>businesses.some(b=>b.id===a.businessId&&b.schedulingResourceId!==a.resourceId)),references=[...new Set(foreign.map(a=>a.requestId))];if(references.length>=10000)throw new AppError("Availability is temporarily unavailable",503);const requests=references.length?await tx.find("requests",{mode:"SERVICE"},{oneOf:{field:"id",values:references}}):[];return {businesses,offerings,resources,allocations,serviceIds:new Set(requests.map(r=>r.id))};});
 const owners=page.businesses.length?await repo.transaction([],tx=>tx.find("accounts",{},{oneOf:{field:"id",values:[...new Set(page.businesses.map(b=>b.ownerId))]},limit:100})):[],eligibleOwners=new Set(owners.filter(owner=>owner.verifiedAt&&!owner.deletedAt).map(owner=>owner.id));
 for(const b of page.businesses){if(!eligibleOwners.has(b.ownerId))continue;const location=publicAnchor(b);
 const rank=point&&location?distanceMiles(point,location):0;if(cursor&&(rank<cursor.rank||rank===cursor.rank&&b.id<=cursor.id))continue;
 const offers=page.offerings.filter(o=>o.businessId===b.id),row=directoryRow(b,offers,q,location);if(!row)continue;
 const availability=q.zipOnly?undefined:nextAvailability(b,offers,page.resources,page.allocations,row,q,budget,page.serviceIds);if(q.available&&!availability)continue;if(availability)row.availability=availability;if(!q.zipOnly)row.offerings=row.offerings.slice(0,3);
 row.cursor=directoryCursor(q,rank,b.id);result.push({rank,id:b.id,row});result.sort((a,b)=>a.rank-b.rank||(a.id<b.id?-1:a.id>b.id?1:0));result.splice(DIRECTORY_PAGE_SIZE);
 }if(page.businesses.length<100)break;afterId=page.businesses.at(-1)!.id;}
 const sums=await reviewSummaries(repo,result.map(r=>r.id));return result.map(r=>({...r.row,reviewSummary:sums[r.id]??{count:0,average:null}}));
}
export function subdomainSlug(host:string,baseHost="jobfray.com"):string|null{return hostSlug(host,baseHost);}

export async function saveSimplifiedSchedule(repo:Repository,token:string|undefined,businessId:string,resourceId:string,input:unknown,now:Date){
 const v=record(input);keys(v,["hours","capacity","storefrontHours","revision"]);const parsed=hours(v.hours);if(!parsed.appointments&&parsed.startIntervalMinutes===undefined)throw new AppError("Choose an appointment interval");
 return repo.transaction(["tenant:"+businessId],async tx=>{await ownerScope(tx,token,businessId,now);const b=(await tx.get("businesses",businessId))!,r=await tenantRecord(tx,"resources",resourceId,businessId);
 if(v.revision!==undefined&&b.revision!==whole(v.revision,0,2147483647))throw new AppError("Your schedule changed. Reload before saving.",409);
 if(b.schedulingResourceId!==r.id)throw new AppError("Use the business appointment schedule",409);
 const within:Repository={transaction:async(_locks,fn)=>fn(tx)};const savedResource=await saveResource(within,token,businessId,r.id,{name:r.name,capacity:v.capacity,hours:simplifiedServiceHours(parsed,hours(v.storefrontHours))},now);
 {if(v.storefrontHours===undefined)throw new AppError("Configure business hours");const opening=hours(v.storefrontHours);if(!Object.values(opening.weekly).some(w=>w.length))throw new AppError("Choose business hours");b.storefrontHours=opening;}
 b.revision++;await tx.put("businesses",b);return {saved:true,revision:b.revision,schedule:{hours:savedResource.hours,storefrontHours:b.storefrontHours,capacity:savedResource.capacity}};});
}

/** Explicit adoption for published legacy businesses: old resources and promises are retained. */
export async function adoptSimplifiedSchedule(repo:Repository,token:string|undefined,businessId:string,input:unknown,now:Date){
 const v=record(input);keys(v,["hours","capacity","storefrontHours","revision","confirmed"]);if(v.confirmed!==true)throw new AppError("Confirm the proposed future schedule and total service durations");const parsed=hours(v.hours);if(!parsed.appointments&&parsed.startIntervalMinutes===undefined)throw new AppError("Choose an appointment interval");
 return repo.transaction(["tenant:"+businessId],async tx=>{await ownerScope(tx,token,businessId,now);let b=(await tx.get("businesses",businessId))!;
 if(b.schedulingResourceId||b.revision!==whole(v.revision,0,2147483647))throw new AppError("Your business changed. Reload before reviewing the new schedule.",409);
 const offers=(await businessOfferings(tx,b.id)).filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"));if(offers.some(o=>o.configurations.some(c=>c.mode!=="SERVICE")))throw new AppError("Keep this historical mixed offering on its existing schedule. Review it separately before adopting service-only scheduling.",409);
 const history=offers.flatMap(o=>o.configurations.flatMap(c=>c.mode==="SERVICE"?[{offeringId:o.id,resourceId:o.resourceId,durationMinutes:c.durationMinutes,bufferBefore:c.bufferBefore,bufferAfter:c.bufferAfter,noticeMinutes:c.noticeMinutes}]:[]));
 if(history.some(c=>c.durationMinutes+c.bufferBefore+c.bufferAfter>1440))throw new AppError("Review services whose full commitment exceeds 24 hours before adopting same-day appointments.",409);
 const within:Repository={transaction:async(_locks,fn)=>fn(tx)};
 const resource=await saveResource(within,token,b.id,null,{name:"Business appointment schedule",capacity:v.capacity,hours:simplifiedServiceHours(parsed,hours(v.storefrontHours))},now);
 for(const o of offers)await saveOffering(within,token,b.id,o.id,{name:o.name,description:o.description,photos:o.photos,active:o.active,resourceId:resource.id,configurations:o.configurations.map(c=>c.mode==="SERVICE"?{...c,noticeMinutes:parsed.appointments?.noticeMinutes??c.noticeMinutes}:c)},now);
 b=(await tx.get("businesses",b.id))!;{if(v.storefrontHours===undefined)throw new AppError("Configure business hours");const opening=hours(v.storefrontHours);if(!Object.values(opening.weekly).some(w=>w.length))throw new AppError("Choose business hours");b.storefrontHours=opening;}
 b.schedulingResourceId=resource.id;b.schedulingLegacy={adoptedAt:now.toISOString(),services:history};b.revision++;await tx.put("businesses",b);await audit(tx,b.id,"GENERATED_SCHEDULE_ADOPTED",b.ownerId,now);return {saved:true,revision:b.revision,schedule:{hours:resource.hours,storefrontHours:b.storefrontHours,capacity:resource.capacity}};});
}

export async function previewSite(repo:Repository,token:string|undefined,businessId:string,now:Date){
 const data=await repo.transaction([],async tx=>{await ownerScope(tx,token,businessId,now);const b=(await tx.get("businesses",businessId))!;return {site:publicBusiness({...b,published:b.draft},await publicServiceOfferings(tx,b,await businessOfferings(tx,b.id))),privateAddress:b.address};});
 return {...data.site,reviewSummary:(await reviewSummaries(repo,[businessId]))[businessId]??{count:0,average:null},reviews:await publicReviewItems(repo,businessId,data.privateAddress)};
}
