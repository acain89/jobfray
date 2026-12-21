"use client";
import {hours as parseHours} from "@/lib/core/validation";
import {offeringPreviewDraft} from "@/lib/domain/schedule-preview";
import {SaveForm} from "./SaveState";
import {TimeZoneSelect} from "./TimeZoneSelect";
import {ServiceTypeSelect} from "./ServiceTypeSelect";
import {readablePhone} from "@/lib/domain/readable";
import {GeneratedSchedule} from "./GeneratedSchedule";
import {DurationInput} from "./ScheduleInputs";
import {emptyOnboarding,type OnboardingDraft} from "@/lib/domain/onboarding";
import { WeeklySchedule } from "./SetupFields";
import { NumericInput } from "@/components/core/NumericInput";
/* eslint-disable @next/next/no-img-element -- Private media requires same-origin session cookies and bypasses image optimization. */
import { useState } from "react";
import type { Business, Offering, Resource, ModeConfig } from "@/lib/core/model";
import { api, imageUpload } from "./api";
import { localInstant, localParts } from "@/lib/core/time";
function cents(value: FormDataEntryValue | null): number {
    const s = String(value ?? "0");
    if (!/^\d+(?:\.\d{1,2})?$/.test(s))
        throw new Error("Use a nonnegative price with at most two decimal places");
    const [a, b = ""] = s.split(".");
    const n = Number(a) * 100 + Number(b.padEnd(2, "0"));
    if (!Number.isSafeInteger(n))
        throw new Error("Price is too large");
    return n;
}
export function ProfileForm({ business, onSaved }: {
    business: Business | null;
    onSaved: () => void;
}) {
    const [error,setError]=useState(""),[copied,setCopied]=useState(false),[busy,setBusy]=useState(false);
    return <SaveForm onSubmit={async (e) => {
            e.preventDefault();
            if(busy)return;setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            try {
                await api("save-profile", { name: f.get("name"), slug: business?.published?business.slug:f.get("slug"), category: f.get("category"), description: f.get("description"), email: f.get("email"), phone: f.get("phone"), address: f.get("address"), addressPublic: f.has("addressPublic"), city: f.get("city"), zip: f.get("zip"), latitude: 0, longitude: 0, timeZone: f.get("timeZone"), modes: [...new Set([...(business?.modes ?? []), "SERVICE"])], directory: f.has("directory") });
                onSaved();
            }
            catch (err) {
                setError((err as Error).message);return false;
            }
            finally{setBusy(false);}
        }}>
    <h2>{business ? "Business information" : "1. Tell us about your business"}</h2>
    <fieldset disabled={busy} className="stack profile-fields" aria-label="Business information fields"><div className="form-grid"><label>Business name<input name="name" defaultValue={business?.name} maxLength={120} required/></label><label>Website address{business?.published?<input readOnly value={"https://"+business.slug+".jobfray.com"}/>:<><input name="slug" defaultValue={business?.slug} pattern="[a-z][a-z0-9\-]{1,38}[a-z0-9]" maxLength={40} required/><small>3-40 lowercase letters, numbers or hyphens.</small></>}</label><ServiceTypeSelect value={business?.category??""}/><label>Business email<input name="email" type="email" defaultValue={business?.email} required/></label><label>Business phone<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(936) 555-0123" defaultValue={business?.phone?readablePhone(business.phone):""} required/></label><TimeZoneSelect value={business?.timeZone??"America/Chicago"}/></div>
    <label>Slogan<textarea aria-label="Slogan" name="description" defaultValue={business?.description} rows={3} maxLength={2000}/></label>

    <div className="form-grid"><label>Operating address (private by default)<input name="address" defaultValue={business?.address} autoComplete="street-address" required/></label><label>City<input name="city" defaultValue={business?.city ?? ""} required/></label><label>ZIP<input name="zip" defaultValue={business?.zip ?? ""} pattern="[0-9]{5}" required/></label></div>
    {business&&business.workerOnboardingVersion!==2&&<label className="check"><input type="checkbox" name="addressPublic" defaultChecked={business.addressPublic}/>Show operating address publicly</label>}<label className="check"><input type="checkbox" name="directory" defaultChecked={business?.directory ?? true}/>Include my published business in the directory</label>
    {business?.published&&<button type="button" onClick={async()=>{try{await navigator.clipboard.writeText("https://"+business.slug+".jobfray.com");setCopied(true);}catch{setError("Unable to copy. Select and copy the website address above.");}}}>{copied?"Copied!":"Copy website address"}</button>}
    </fieldset>{error && <p className="error-text" role="alert">{error}</p>}
  </SaveForm>;
}
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const clock = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const minute = (v: FormDataEntryValue | null) => { const [h, m] = String(v).split(":").map(Number); return h! * 60 + m!; };
function LegacyResourceForm({ business, resource, onSaved }: {
    business: Business;
    resource: Resource | null;
    onSaved: () => void;
}) {
    const [businessHours,setBusinessHours]=useState<import("@/lib/core/model").Hours>(business.storefrontHours??{weekly:{},exceptions:{},blocked:[]});
    const [schedule,setSchedule]=useState<import("@/lib/core/model").Hours>(()=>resource?.hours??{weekly:Object.fromEntries(weekdays.map((_,i)=>[i,i>0&&i<6?[{start:540,end:1020}]:[]])),exceptions:{},blocked:[]});
    const [exceptions, setExceptions] = useState<{
        date: string;
        closed: boolean;
        start: string;
        end: string;
    }[]>(Object.entries(resource?.hours.exceptions ?? {}).map(([date, w]) => ({ date, closed: !w.length, start: clock(w[0]?.start ?? 540), end: clock(w[0]?.end ?? 1020) }))), [blocks, setBlocks] = useState<{
        start: string;
        end: string;
        originalStart?: string;
        originalEnd?: string;
    }[]>((resource?.hours.blocked ?? []).map(b => ({ start: localParts(Date.parse(b.start), business.timeZone).local, end: localParts(Date.parse(b.end), business.timeZone).local, originalStart: b.start, originalEnd: b.end }))), [error, setError] = useState("");
    return <SaveForm extra={JSON.stringify({businessHours,schedule,exceptions,blocks})} onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            const f = new FormData(e.currentTarget);
            try {
                const weekly = schedule.weekly;
                if (new Set(exceptions.map(v => v.date)).size !== exceptions.length)
                    throw new Error("Use one exception per date.");
                const blocked = blocks.map(b => ({ start: b.originalStart && localParts(Date.parse(b.originalStart), business.timeZone).local === b.start ? b.originalStart : new Date(localInstant(b.start, business.timeZone)).toISOString(), end: b.originalEnd && localParts(Date.parse(b.originalEnd), business.timeZone).local === b.end ? b.originalEnd : new Date(localInstant(b.end, business.timeZone)).toISOString() }));
                await api("save-resource", { businessId: business.id, id: resource?.id, resource: { name: f.get("name"), capacity: Number(f.get("capacity")), businessHours, hours: { weekly, exceptions: Object.fromEntries(exceptions.map(v => [v.date, v.closed ? [] : [{ start: minute(v.start), end: minute(v.end) },...(resource?.hours.exceptions[v.date]?.slice(1)??[])]])), blocked } } });
                onSaved();
            }
            catch (err) {
                setError((err as Error).message);return false;
            }
        }}>
    <h2>{resource ? "Edit shared capacity" : "Add shared capacity"}</h2><p>A pool can be shared by multiple offerings. No employee, room or seat assignments are needed. Times use {business.timeZone}.</p>
    <div className="form-grid"><label>Pool name<input name="name" defaultValue={resource?.name ?? "Main capacity"} maxLength={100} required/></label><label>Available units<NumericInput name="capacity"  min={1} max={10000} defaultValue={resource?.capacity ?? 1} required/></label></div>
    <section><h3>Business hours</h3><WeeklySchedule prefix="Business " hours={businessHours} onChange={setBusinessHours}/></section>
    <section><h3>Appointment availability</h3><WeeklySchedule hours={schedule} onChange={setSchedule}/></section>
    <fieldset><legend>Date-specific exceptions</legend>{exceptions.map((v, i) => <div className="form-grid" key={i}><label>Date<input type="date" value={v.date} onChange={e => setExceptions(a => a.map((x, n) => i === n ? { ...x, date: e.target.value } : x))} required/></label><label className="check"><input type="checkbox" checked={v.closed} onChange={e => setExceptions(a => a.map((x, n) => i === n ? { ...x, closed: e.target.checked } : x))}/>Closed</label>{!v.closed && <><label>Open<input type="time" value={v.start} onChange={e => setExceptions(a => a.map((x, n) => i === n ? { ...x, start: e.target.value } : x))}/></label><label>Close<input type="text" pattern="([01][0-9]|2[0-3]):[0-5][0-9]|24:00" maxLength={5} value={v.end} onChange={e => setExceptions(a => a.map((x, n) => i === n ? { ...x, end: e.target.value } : x))}/></label></>}<button type="button" onClick={() => setExceptions(a => a.filter((_, n) => n !== i))}>Remove exception</button></div>)}<button type="button" onClick={() => setExceptions(a => [...a, { date: "", closed: true, start: "09:00", end: "17:00" }])}>Add date exception</button></fieldset>
    <fieldset><legend>Blocked occupancy periods</legend><p>{blocks.length} periods are blocked. Remove a row to unblock future availability. Confirmed obligations remain intact.</p>{blocks.map((v, i) => <div className="form-grid" key={i}><label>Start<input type="datetime-local" value={v.start} onChange={e => setBlocks(a => a.map((x, n) => i === n ? { ...x, start: e.target.value } : x))} required/></label><label>End<input type="datetime-local" value={v.end} onChange={e => setBlocks(a => a.map((x, n) => i === n ? { ...x, end: e.target.value } : x))} required/></label><button type="button" onClick={() => setBlocks(a => a.filter((_, n) => n !== i))}>Remove blocked period</button></div>)}<button type="button" onClick={() => setBlocks(a => [...a, { start: "", end: "" }])}>Add blocked period</button></fieldset>
    <p>Today through the next 29 local dates. Checkout holds last 15 minutes. Existing confirmed obligations remain intact when these settings change.</p>{error && <p role="alert" className="error-text">{error}</p>}
  </SaveForm>;
}
function ServiceFields({ config,business }: { config: ModeConfig | undefined;business:Business }) {
    const [duration,setDuration]=useState(config?.mode==="SERVICE"?config.durationMinutes+(business.schedulingResourceId?config.bufferBefore+config.bufferAfter:0):60);
    const [mobile, setMobile] = useState(config?.fulfillments.includes("MOBILE") ?? false);
    const [kind, setKind] = useState(config ? ["FIXED", "ESTIMATED", "QUOTE_REQUIRED"].includes(config.price.kind) ? config.price.kind : "" : "FIXED");
    return <fieldset><legend>Service settings</legend><div className="check-row"><label className="check"><input name="SERVICE-MOBILE" type="checkbox" checked={mobile} onChange={e => setMobile(e.target.checked)}/>I am mobile.</label><label className="check"><input name="SERVICE-STOREFRONT" type="checkbox" defaultChecked={config?.fulfillments.includes("STOREFRONT") ?? true}/>I have a storefront.</label></div>
    <div className="form-grid">{business.maximumTravelMiles!==undefined?<input type="hidden" name="SERVICE-radius" value={mobile?business.maximumTravelMiles:0}/>:mobile ? <label>{business.schedulingResourceId?"Maximum travel radius (miles)":"Service radius (miles)"}<NumericInput  name="SERVICE-radius" min="0.01" step="any" max={500} required defaultValue={config?.radiusMiles ?? 10}/></label> : <input type="hidden" name="SERVICE-radius" value="0"/>}
    <label>Pricing<select name="SERVICE-price" required value={kind} onChange={e => setKind(e.target.value)}>{kind === "" && <option value="">Choose a service pricing type</option>}<option value="FIXED">Fixed price</option><option value="ESTIMATED">Estimated price range</option><option value="QUOTE_REQUIRED">Custom quote required</option></select></label>
    {kind === "FIXED" && <label>Fixed service price (USD)<NumericInput name="SERVICE-cents"  min={0} step="0.01" required defaultValue={config && "cents" in config.price ? (config.price.cents / 100).toFixed(2) : "0.00"}/></label>}
    {kind === "ESTIMATED" && <><label>Estimated minimum (USD)<NumericInput name="SERVICE-minimum-price"  min={0} step="0.01" required defaultValue={config?.price.kind === "ESTIMATED" ? (config.price.minimumCents / 100).toFixed(2) : ""}/></label><label>Estimated maximum (USD)<NumericInput name="SERVICE-maximum-price"  min={0} step="0.01" required defaultValue={config?.price.kind === "ESTIMATED" ? (config.price.maximumCents / 100).toFixed(2) : ""}/></label><p>An estimate is not a guaranteed fixed price. Agree the final service price directly with your customer.</p></>}
    <DurationInput min={15} label="Estimated service duration" value={duration} onChange={setDuration}/><input type="hidden" name="SERVICE-duration" value={duration}/>{business.schedulingResourceId?<><input type="hidden" name="SERVICE-before" value="0"/><input type="hidden" name="SERVICE-after" value="0"/><input type="hidden" name="SERVICE-notice" value={config?.mode==="SERVICE"?config.noticeMinutes:60}/></>:<>
    <label>Buffer before (minutes)<NumericInput name="SERVICE-before"  min={0} max={1440} required defaultValue={config?.mode === "SERVICE" ? config.bufferBefore : 0}/></label>
    <label>Buffer after (minutes)<NumericInput name="SERVICE-after"  min={0} max={1440} required defaultValue={config?.mode === "SERVICE" ? config.bufferAfter : 0}/></label>
    <label>Minimum notice (minutes)<NumericInput name="SERVICE-notice"  min={0} max={43200} required defaultValue={config?.mode === "SERVICE" ? config.noticeMinutes : 60}/></label></>}</div>
    {kind === "" && <p>Historical pricing is retained until you explicitly choose a service pricing type. No price is converted automatically.</p>}
    {kind === "QUOTE_REQUIRED" && <p>Quote requests are free. Customers request a free structured quote before choosing an appointment. This option never starts a payment.</p>}
    </fieldset>;
}
export function OfferingForm({ business, resources, offering, onSaved }: {
    business: Business;
    resources: Resource[];
    offering: Offering | null;
    onSaved: () => void;
}) {
    const retired = offering?.configurations.some(c => c.mode !== "SERVICE") ?? false;
    const [savedId,setSavedId]=useState(offering?.id);
    const [photos, setPhotos] = useState(offering?.photos ?? []), [error, setError] = useState("");
    return <SaveForm allowInitial={!offering} onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            const f = new FormData(e.currentTarget);
            try {
                const kind = String(f.get("SERVICE-price"));
                const price = kind === "QUOTE_REQUIRED" ? { kind } : kind === "ESTIMATED" ? { kind, minimumCents: cents(f.get("SERVICE-minimum-price")), maximumCents: cents(f.get("SERVICE-maximum-price")) } : { kind, cents: cents(f.get("SERVICE-cents")) };
                const configs = retired ? offering!.configurations : [{ mode: "SERVICE", fulfillments: (["MOBILE", "STOREFRONT"] as const).filter(v => f.has("SERVICE-" + v)), radiusMiles: Number(f.get("SERVICE-radius")), price, durationMinutes: Number(f.get("SERVICE-duration")), bufferBefore: Number(f.get("SERVICE-before")), bufferAfter: Number(f.get("SERVICE-after")), noticeMinutes: Number(f.get("SERVICE-notice")) }];
                const saved=await api<Offering>("save-offering", { businessId: business.id, id: savedId, offering: { name: f.get("name"), description:f.get("description"), photos, active: f.has("active"), resourceId: retired ? offering!.resourceId : f.get("resourceId") || null, configurations: configs } });
                setSavedId(saved.id);onSaved();
            }
            catch (err) {
                setError((err as Error).message);return false;
            }
        }}>
    <input type="hidden" value={JSON.stringify(photos)} readOnly/><h2>{offering||savedId ? "Edit service" : "Add a service"}</h2><label>Name<input name="name" defaultValue={offering?.name} maxLength={120} required/></label><label>Service description (optional)<textarea name="description" defaultValue={offering?.description??""} maxLength={2000}/></label>
    {retired ? <p>Historical offering. Its retired configurations and capacity pool are preserved; they cannot be changed or reactivated. Create a service for new work.</p> : <>{business.schedulingResourceId?<input type="hidden" name="resourceId" value={business.schedulingResourceId}/>:<label>Shared capacity pool<select name="resourceId" required defaultValue={offering?.resourceId ?? ""}><option value="">Choose availability and capacity</option>{resources.map(r => <option value={r.id} key={r.id}>{r.name} / {r.capacity} units</option>)}</select></label>}<ServiceFields business={business} config={offering?.configurations.find(c => c.mode === "SERVICE")}/></>}
    <label>Offering photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={async (e) => {
            try {
                const ids: string[] = [];
                for (const file of Array.from(e.target.files ?? []).slice(0, 8 - photos.length))
                    ids.push(await imageUpload(file, business.id, "BUSINESS"));
                setPhotos(v => [...v, ...ids]);
            }
            catch (err) {
                setError((err as Error).message);return false;
            }
        }}/></label><div className="photo-grid">{photos.map(id => <div key={id}><img src={"/media/" + id} alt="Offering preview" width={160} height={110}/><button type="button" onClick={() => setPhotos(a => a.filter(v => v !== id))}>Remove photo</button></div>)}</div>
    <label className="check"><input type="checkbox" name="active" defaultChecked={offering?.active ?? true} disabled={retired && !offering?.active}/>Active for new requests</label>{error && <p className="error-text" role="alert">{error}</p>}
  </SaveForm>;
}


export function ResourceForm(props:{business:Business;resource:Resource|null;onSaved:()=>void;hasStorefront?:boolean;offerings?:Offering[]}){
 const [adopting,setAdopting]=useState(false);
 if(props.resource?.hours.appointments)return <GeneratedResourceForm {...props} resource={props.resource}/>;
 if(adopting&&props.resource)return <GeneratedResourceForm {...props} resource={props.resource} adopting onCancel={()=>setAdopting(false)}/>;
 return <div className="stack">{props.resource&&!props.business.schedulingResourceId&&<section className="notice"><h2>Keep your current schedule, or review appointment starts</h2><p>Your current settings and existing appointments stay unchanged until you explicitly confirm a replacement.</p><button type="button" onClick={()=>setAdopting(true)}>Review appointment start times</button></section>}<LegacyResourceForm {...props}/></div>;
}
function validGeneratedSchedule(draft:OnboardingDraft){try{const hours=parseHours(draft.schedule.hours),opening=parseHours(draft.schedule.storefrontHours),capacity=Number(draft.schedule.capacity);return !!Object.keys(hours.appointments?.weekly??{}).length&&Object.values(opening.weekly).some(w=>w.length)&&Number.isSafeInteger(capacity)&&capacity>=1&&capacity<=10000;}catch{return false;}}
function GeneratedResourceForm({business,resource,onSaved,hasStorefront,adopting=false,offerings=[],onCancel}:{business:Business;resource:Resource;onSaved:()=>void;hasStorefront?:boolean;adopting?:boolean;offerings?:Offering[];onCancel?:()=>void}){
 const [draft,setDraft]=useState<OnboardingDraft>(()=>{const d=emptyOnboarding().draft,storefront=hasStorefront??!!business.storefrontHours,selected=Object.keys(resource.hours.weekly).filter(k=>resource.hours.weekly[k]?.length),weekly=Object.fromEntries((selected.length?selected:["1","2","3","4","5"]).map(k=>[k,{first:540,count:8,spacing:75}]));const actual=offerings.filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE")).map(o=>{const c=o.configurations.find(c=>c.mode==="SERVICE")!;return {key:o.id,item:{...d.item,name:o.name,description:o.description,priceKind:c.price.kind,amount:c.price.kind==="FIXED"?String(c.price.cents/100):c.price.kind==="ESTIMATED"?String(c.price.minimumCents/100):"",maximumAmount:c.price.kind==="ESTIMATED"?String(c.price.maximumCents/100):"",duration:String(c.mode==="SERVICE"?c.durationMinutes+(adopting?c.bufferBefore+c.bufferAfter:0):60)},serving:c.fulfillments.map(f=>f==="MOBILE"?"TRAVEL" as const:"VISIT" as const)}});return {...d,...(actual[0]?{item:actual[0].item,additionalServices:actual.slice(1)}:{}),profile:{...d.profile,timeZone:business.timeZone},serving:storefront?["VISIT"]:["TRAVEL"],schedule:{...d.schedule,capacity:String(resource.capacity),hours:adopting?{...resource.hours,weekly:Object.fromEntries(Object.keys(weekly).map(k=>[k,[{start:0,end:1440}]])),appointments:{version:1,noticeMinutes:60,weekly}}:resource.hours,...(business.storefrontHours?{storefrontHours:business.storefrontHours}:{})}};}),[error,setError]=useState(""),[confirmed,setConfirmed]=useState(false);
 return <SaveForm className="card stack appointment-settings-form" extra={JSON.stringify(draft.schedule)} valid={(!adopting||confirmed)&&validGeneratedSchedule(draft)} allowInitial={adopting} onSubmit={async e=>{e.preventDefault();try{await api(adopting?"adopt-simplified-schedule":"save-simplified-schedule",{businessId:business.id,resourceId:resource.id,schedule:{capacity:Number(draft.schedule.capacity),hours:draft.schedule.hours,...(adopting?{revision:business.revision,confirmed}:{}),...(draft.schedule.storefrontHours?{storefrontHours:draft.schedule.storefrontHours}:{})}});onSaved();}catch(e){setError((e as Error).message);return false;}}}><h2>{adopting?"Review your proposed appointment schedule":"Appointment schedule"}</h2>{adopting&&<section><p>This replaces future appointment scheduling across your services. Total durations include your saved buffers. Existing appointments keep their original commitments.</p><ul>{offerings.filter(o=>o.active).flatMap(o=>o.configurations.flatMap(c=>c.mode==="SERVICE"?<li key={o.id}>{o.name}: {c.durationMinutes+c.bufferBefore+c.bufferAfter} minutes total.</li>:[]))}</ul></section>}<GeneratedSchedule draft={offeringPreviewDraft(draft,offerings,adopting)} onChange={next=>{setConfirmed(false);setDraft(current=>({...current,schedule:next.schedule}));}}/>{adopting&&<label className="check"><input type="checkbox" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I confirm these future scheduling settings and total service durations.</label>}{onCancel&&<button type="button" onClick={onCancel}>Keep existing schedule</button>}{error&&<p role="alert">{error}</p>}</SaveForm>;
}
