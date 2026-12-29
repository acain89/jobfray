"use client";
import {PhoneInput} from "./PhoneInput";
import {WebsiteAddress} from "./WebsiteAddress";
import {hours as parseHours} from "@/lib/core/validation";
import {serviceStartInterval,simplifiedServiceHours} from "@/lib/core/time";
import {offeringPreviewDraft,scheduleSnapshot} from "@/lib/domain/schedule-preview";
import {SaveForm} from "./SaveState";
import {TimeZoneSelect} from "./TimeZoneSelect";
import {ServiceTypeSelect} from "./ServiceTypeSelect";
import {readablePhone} from "@/lib/domain/readable";
import {GeneratedSchedule} from "./GeneratedSchedule";
import {DurationInput} from "./ScheduleInputs";
import {emptyOnboarding,type OnboardingDraft} from "@/lib/domain/onboarding";
import { NumericInput } from "@/components/core/NumericInput";
/* eslint-disable @next/next/no-img-element -- Private media requires same-origin session cookies and bypasses image optimization. */
import { useEffect,useRef,useState } from "react";
import type { Business, Offering, Resource, ModeConfig, Hours } from "@/lib/core/model";
import { api, imageUpload } from "./api";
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
    const [slug,setSlug]=useState(business?.slug??""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
    return <SaveForm onSubmit={async (e) => {
            e.preventDefault();
            if(busy)return;setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            try {
                await api("save-profile", { name: f.get("name"), slug: business?.published?business.slug:slug, category: f.get("category"), description: f.get("description"), email: f.get("email"), phone: f.get("phone"), address: f.get("address"), addressPublic: f.has("addressPublic"), city: f.get("city"), zip: f.get("zip"), latitude: 0, longitude: 0, timeZone: f.get("timeZone"), modes: [...new Set([...(business?.modes ?? []), "SERVICE"])], directory: true });
                onSaved();
            }
            catch (err) {
                setError((err as Error).message);return false;
            }
            finally{setBusy(false);}
        }}>
    <h2>{business ? "Business information" : "1. Tell us about your business"}</h2>
    <fieldset disabled={busy} className="stack profile-fields" aria-label="Business information fields"><div className="form-grid"><label>Business name<input name="name" defaultValue={business?.name} maxLength={120} required/></label><WebsiteAddress value={slug} onChange={setSlug} locked={!!business?.published}/><ServiceTypeSelect value={business?.category??""}/><label>Business email<input name="email" type="email" defaultValue={business?.email} required/></label><label>Business phone<PhoneInput name="phone" inputMode="tel" autoComplete="tel" placeholder="(936) 555-0123" defaultValue={business?.phone?readablePhone(business.phone):""} required/></label><TimeZoneSelect value={business?.timeZone??"America/Chicago"}/></div>
    <label>Slogan<textarea aria-label="Slogan" name="description" defaultValue={business?.description} rows={3} maxLength={3000}/></label>

    <div className="form-grid"><label>Operating address (private by default)<input name="address" defaultValue={business?.address} autoComplete="street-address" required/></label><label>City<input name="city" defaultValue={business?.city ?? ""} required/></label><label>ZIP<input name="zip" defaultValue={business?.zip ?? ""} pattern="[0-9]{5}" required/></label></div>
    {business&&business.workerOnboardingVersion!==2&&<label className="check"><input type="checkbox" name="addressPublic" defaultChecked={business.addressPublic}/>Show operating address publicly</label>}<p className="field-help">Your published website will automatically appear in JobFray’s local business directory.</p>
    </fieldset>{error && <p className="error-text" role="alert">{error}</p>}
  </SaveForm>;
}
function ServiceFields({ config,business }: { config: ModeConfig | undefined;business:Business }) {
    const [duration,setDuration]=useState(config?.mode==="SERVICE"?config.durationMinutes+config.bufferBefore+config.bufferAfter:60);
    const [mobile, setMobile] = useState(config?.fulfillments.includes("MOBILE") ?? false);
    const [kind, setKind] = useState(config ? ["FIXED", "ESTIMATED", "QUOTE_REQUIRED"].includes(config.price.kind) ? config.price.kind : "" : "FIXED");
    return <fieldset><legend>Service settings</legend><div className="check-row"><label className="check"><input name="SERVICE-MOBILE" type="checkbox" checked={mobile} onChange={e => setMobile(e.target.checked)}/>I am mobile.</label><label className="check"><input name="SERVICE-STOREFRONT" type="checkbox" defaultChecked={config?.fulfillments.includes("STOREFRONT") ?? true}/>I have a storefront.</label></div>
    <div className="form-grid">{business.maximumTravelMiles!==undefined?<input type="hidden" name="SERVICE-radius" value={mobile?business.maximumTravelMiles:0}/>:mobile ? <label>{business.schedulingResourceId?"Maximum travel radius (miles)":"Service radius (miles)"}<NumericInput  name="SERVICE-radius" min="0.01" step="any" max={500} required defaultValue={config?.radiusMiles ?? 10}/></label> : <input type="hidden" name="SERVICE-radius" value="0"/>}
    <label>Pricing<select name="SERVICE-price" required value={kind} onChange={e => setKind(e.target.value)}>{kind === "" && <option value="">Choose a service pricing type</option>}<option value="FIXED">Fixed price</option><option value="ESTIMATED">Estimated price range</option><option value="QUOTE_REQUIRED">Custom quote required</option></select></label>
    {kind === "FIXED" && <label>Fixed service price (USD)<NumericInput name="SERVICE-cents"  min={0} step="0.01" required defaultValue={config && "cents" in config.price ? (config.price.cents / 100).toFixed(2) : "0.00"}/></label>}
    {kind === "ESTIMATED" && <><label>Estimated minimum (USD)<NumericInput name="SERVICE-minimum-price"  min={0} step="0.01" required defaultValue={config?.price.kind === "ESTIMATED" ? (config.price.minimumCents / 100).toFixed(2) : ""}/></label><label>Estimated maximum (USD)<NumericInput name="SERVICE-maximum-price"  min={0} step="0.01" required defaultValue={config?.price.kind === "ESTIMATED" ? (config.price.maximumCents / 100).toFixed(2) : ""}/></label><p>An estimate is not a guaranteed fixed price. Agree the final service price directly with your customer.</p></>}
    <DurationInput min={15} label="Estimated service duration" value={duration} onChange={setDuration}/><input type="hidden" name="SERVICE-duration" value={duration}/><small>Include preparation and cleanup time.</small><input type="hidden" name="SERVICE-notice" value={config?.mode==="SERVICE"?config.noticeMinutes:60}/></div>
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
                const configs = retired ? offering!.configurations : [{ mode: "SERVICE", fulfillments: (["MOBILE", "STOREFRONT"] as const).filter(v => f.has("SERVICE-" + v)), radiusMiles: Number(f.get("SERVICE-radius")), price, durationMinutes: Number(f.get("SERVICE-duration")), bufferBefore: 0, bufferAfter: 0, noticeMinutes: Number(f.get("SERVICE-notice")) }];
                const saved=await api<Offering>("save-offering", { businessId: business.id, id: savedId, offering: { name: f.get("name"), description:f.get("description"), photos, active: f.has("active"), resourceId: retired ? offering!.resourceId : f.get("resourceId") || null, configurations: configs } });
                setSavedId(saved.id);onSaved();
            }
            catch (err) {
                setError((err as Error).message);return false;
            }
        }}>
    <input type="hidden" value={JSON.stringify(photos)} readOnly/><h2>{offering||savedId ? "Edit service" : "Add a service"}</h2><label>Name<input name="name" defaultValue={offering?.name} maxLength={120} required/></label><label>Service description (optional)<textarea name="description" defaultValue={offering?.description??""} maxLength={2000}/></label>
    {retired ? <p>Historical offering. Its retired configurations and capacity pool are preserved; they cannot be changed or reactivated. Create a service for new work.</p> : <><input type="hidden" name="resourceId" value={business.schedulingResourceId??resources[0]?.id??""}/><ServiceFields business={business} config={offering?.configurations.find(c => c.mode === "SERVICE")}/></>}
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
 if(!props.resource)return <p>Complete business setup to configure your appointment schedule.</p>;
 return <GeneratedResourceForm {...props} resource={props.resource} adopting={!props.business.schedulingResourceId}/>;
}
function validGeneratedSchedule(draft:OnboardingDraft){try{parseHours(draft.schedule.hours);const opening=parseHours(draft.schedule.storefrontHours),capacity=Number(draft.schedule.capacity);return Object.values(opening.weekly).some(w=>w.length)&&Number.isSafeInteger(capacity)&&capacity>=1&&capacity<=10000;}catch{return false;}}
function GeneratedResourceForm({business,resource,onSaved,hasStorefront,adopting=false,offerings=[],onCancel}:{business:Business;resource:Resource;onSaved:()=>void;hasStorefront?:boolean;adopting?:boolean;offerings?:Offering[];onCancel?:()=>void}){
 const [acknowledged,setAcknowledged]=useState<string|undefined>(undefined),[externalBusy,setExternalBusy]=useState(false),[draft,setDraft]=useState<OnboardingDraft>(()=>{const d=emptyOnboarding().draft,opening=business.storefrontHours??resource.hours;return {...d,profile:{...d.profile,timeZone:business.timeZone},schedule:{...d.schedule,capacity:String(resource.capacity),hours:{...simplifiedServiceHours(resource.hours,opening),startIntervalMinutes:serviceStartInterval(resource.hours)},storefrontHours:opening}};}),[error,setError]=useState("");void hasStorefront;void onCancel;

 const readSnapshot=scheduleSnapshot(resource.hours,business.storefrontHours,resource.capacity),baseline=useRef({revision:business.revision,snapshot:readSnapshot});
 useEffect(()=>{if(baseline.current.snapshot===readSnapshot)baseline.current.revision=business.revision;},[readSnapshot,business.revision]);
 const persist=async(hours:Hours)=>{const result=await api<{revision:number;schedule:{hours:Hours;storefrontHours:Hours;capacity:number}}>(adopting?"adopt-simplified-schedule":"save-simplified-schedule",{businessId:business.id,resourceId:resource.id,schedule:{capacity:Number(draft.schedule.capacity),hours,revision:baseline.current.revision,...(adopting?{confirmed:true}:{}),storefrontHours:draft.schedule.storefrontHours}});baseline.current={revision:result.revision,snapshot:scheduleSnapshot(result.schedule.hours,result.schedule.storefrontHours,result.schedule.capacity)};};

 return <SaveForm acknowledged={acknowledged} externalBusy={externalBusy} className="card stack appointment-settings-form" extra={JSON.stringify(draft.schedule)} valid={validGeneratedSchedule(draft)} allowInitial={adopting} onSubmit={async e=>{e.preventDefault();try{await persist(draft.schedule.hours!);onSaved();}catch(e){setError((e as Error).message);return false;}}}><h2>Appointment schedule</h2><GeneratedSchedule context="management" onPersist={async hours=>{setExternalBusy(true);try{await persist(hours);setAcknowledged(JSON.stringify({...draft.schedule,hours}));onSaved();}finally{setExternalBusy(false);}}} previewBusinessId={business.id} previewOfferingIds={offerings.filter(o=>o.active).flatMap(o=>o.configurations.flatMap(c=>c.mode==="SERVICE"?[o.id]:[]))} draft={offeringPreviewDraft({...draft,profile:{...draft.profile,timeZone:business.timeZone}},offerings)} previewConfigurations={offerings.filter(o=>o.active).flatMap(o=>o.configurations.flatMap(c=>c.mode==="SERVICE"?[c]:[]))} onChange={next=>setDraft(current=>({...current,schedule:next.schedule}))}/>{error&&<p role="alert">{error}</p>}</SaveForm>;
}
