/* eslint-disable @next/next/no-img-element -- Private media requires same-origin session cookies and bypasses image optimization. */
"use client";
import {SaveButton} from "./SaveState";
import {ServiceTypeSelect} from "./ServiceTypeSelect";
import {safeWebsiteContent} from "@/lib/domain/website";
import { useEffect, useRef, useState } from "react";
import type { Business, Offering, WebsiteContent } from "@/lib/core/model";
import { api, imageUpload, registerDraftFlush, flushDraft, query } from "./api";
import { DraftSaver } from "@/lib/domain/draft-save";
import { SiteView, PAGE_COLORS, CURATED_COMPONENT_COLORS, TRIM_COLORS,type SiteData } from "./SiteView";
export function Builder({ business, offerings, design,onDraftChange,onCategorySaved }: {
    business: Business;
    offerings: Offering[];
    design: boolean;
    onDraftChange?:()=>void;
    onCategorySaved?:(category:string)=>void;
}) {
    const [value, setValue] = useState<WebsiteContent>(business.draft), [state, setState] = useState("Unchanged"), [error, setError] = useState(""), [retry, setRetry] = useState(0);
    const [projection,setProjection]=useState<SiteData|null>(null),[previewError,setPreviewError]=useState("");
    useEffect(()=>{let live=true;void query<SiteData>("preview-site",{businessId:business.id}).then(site=>{if(live){setProjection(site);setPreviewError("");}}).catch(e=>{if(live)setPreviewError(e.message);});return()=>{live=false;};},[business.id,offerings,retry]);
    const logoInput=useRef<HTMLInputElement>(null);
    const [uploading,setUploading]=useState(false),[logoError,setLogoError]=useState("");
    const [category,setCategory]=useState(business.category),[categoryBusy,setCategoryBusy]=useState(false),[categoryError,setCategoryError]=useState(""),[savedCategory,setSavedCategory]=useState(business.category),[categoryStatus,setCategoryStatus]=useState<"unchanged"|"modified"|"saving"|"saved">("unchanged");
    const saveCategory=async(next:string)=>{if(categoryBusy)return;setCategoryBusy(true);setCategoryStatus("saving");setCategoryError("");try{await api("business-category",{businessId:business.id,category:next});setSavedCategory(next);setCategoryStatus("saved");onCategorySaved?.(next);onDraftChange?.();}catch(error){setCategoryStatus("modified");setCategoryError((error as Error).message);}finally{setCategoryBusy(false);}};
    const generation = useRef(0), dirty = useRef(false), latest = useRef(value);
    const [saver] = useState(() => new DraftSaver(business.draft, business.revision, {
        write: async (next, revision) => {return (await api<{
            revision: number;
        }>("autosave", { businessId: business.id, revision, content: next, design: true })).revision;},
        read: async () => {
            const current = await query<{
                business: Business | null;
            }>("workspace");
            if (current.business?.id !== business.id)
                throw new Error("Business session changed");
            return { value: current.business.draft, revision: current.business.revision };
        }
    }));
    useEffect(() => {
        latest.current = value;
        const current = ++generation.current, changed = !saver.isSaved(value);
        dirty.current = changed;
        const save = async () => {
            try {
                if(changed)setState("Saving...");
                await saver.save(value);
                if (current === generation.current) {
                    dirty.current = false;
                    setState(changed?"Saved":"Unchanged");
                    setError("");
                }
            }
            catch (e) {
                if (current === generation.current) {
                    dirty.current = true;
                    setState("Unsaved changes");
                    setError((e as Error).message);
                }
                throw e;
            }
        };
        const timer = changed ? setTimeout(() => { void save().catch(() => { }); }, 700) : undefined;
        if (!changed)
            queueMicrotask(() => {
                if (current === generation.current)
                    setState(current=>current==="Saved"?"Saved":"Unchanged");
            });
        registerDraftFlush(async () => { clearTimeout(timer); await save(); });
        return () => { clearTimeout(timer); registerDraftFlush(undefined); };
    }, [value, saver, retry]);
    useEffect(() => () => {
        if (dirty.current)
            void saver.save(latest.current).catch(() => { });
    }, [saver]);
    useEffect(() => {
        const warn = (e: BeforeUnloadEvent) => {
            if (dirty.current) {
                e.preventDefault();
            }
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, []);
    const change = (update: Partial<WebsiteContent>) => (onDraftChange?.(),setState("Modified"), setValue(current => ({ ...current, ...update })));
    return <div className="builder-layout"><div className="builder-toolbar"><SaveButton type="button" status={state==="Saved"?"saved":state==="Saving..."?"saving":state==="Unchanged"?"unchanged":"modified"} valid={!uploading} onClick={()=>void flushDraft().catch(()=>{})}/>{error && <div role="alert"><p>{error}</p><button type="button" onClick={() => setRetry(v => v + 1)}>Retry save</button></div>}</div><section className="preview-panel" aria-label="Website browser preview"><div className="preview-url">{business.slug}.jobfray.com</div><div className="preview-scroll" tabIndex={0} aria-label="Scrollable website preview">{projection&&projection.id===business.id?<SiteView preview availabilityRevision={business.revision} site={{...projection,content:safeWebsiteContent(value,business.address)}}/>:previewError?<div role="alert"><p>{previewError}</p><button type="button" onClick={()=>setRetry(v=>v+1)}>Reload preview</button></div>:<p role="status">Loading website preview...</p>}</div></section><section className="editor-panel stack" aria-label="Website customization"><div className="section-heading"><h2>{design ? "Website design" : "Website content"}</h2></div>

    {design && <>
      {([["page", PAGE_COLORS, "Page"], ["components", CURATED_COMPONENT_COLORS, "Components"], ["trim", TRIM_COLORS, "Headers and trim"]] as const).map(([key, colors, label]) => <fieldset key={key}><legend>{label} color reel</legend><div className="color-reel">{colors.map((color, index) => <button key={color} type="button" aria-label={`${label} color ${index + 1}`} aria-pressed={key==="components"?(value.theme.componentColor??CURATED_COMPONENT_COLORS[value.theme.components])===color:value.theme[key] === index} style={{ backgroundColor: color }} onClick={() => change({ theme: { ...value.theme, ...(key==="components"?{componentColor:color}:{[key]:index}) } })}/>)}</div></fieldset>)}
      <label>Button style<select value={value.theme.button} onChange={e => change({ theme: { ...value.theme, button: e.target.value as WebsiteContent["theme"]["button"] } })}><option value="SOFT">Soft corners</option><option value="ROUND">Rounded</option><option value="SQUARE">Square</option></select></label>
      <label>Letter style<select value={value.theme.letters} onChange={e => change({ theme: { ...value.theme, letters: Number(e.target.value) } })}>{["Modern", "Editorial", "Clear", "Friendly", "Classic"].map((v, i) => <option value={i} key={v}>{v}</option>)}</select></label>
    </>}
    <fieldset disabled={categoryBusy} aria-label="Service type settings"><ServiceTypeSelect value={category} onChange={next=>{setCategory(next);setCategoryError("");if(next===savedCategory)setCategoryStatus("unchanged");else void saveCategory(next);}}/><SaveButton type="button" status={categoryStatus} onClick={()=>void saveCategory(category)}/>{categoryError&&<p role="alert">{categoryError}</p>}</fieldset>
    <label>Slogan<textarea aria-label="Slogan" value={value.description} maxLength={3000} rows={3} onChange={e=>change({description:e.target.value})}/></label>
    <section className="stack"><h3>Business logo</h3><input ref={logoInput} hidden type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload Logo" onChange={async e=>{const input=e.currentTarget,file=input.files?.[0];if(!file)return;setLogoError("");setUploading(true);try{const logo=await imageUpload(file,business.id,"BUSINESS","","LOGO");change({logo,logoScreening:1});}catch(err){setLogoError((err as Error).message);}finally{input.value="";setUploading(false);}}}/>
    {!value.logo&&<button type="button" disabled={uploading} onClick={()=>logoInput.current?.click()}>Upload Logo</button>}
    {value.logo&&<div className="stack"><img className="business-logo" src={"/media/"+value.logo} alt="Business logo" width={160} height={160}/><div className="actions"><button type="button" disabled={uploading} onClick={()=>logoInput.current?.click()}>Replace Logo</button><button type="button" disabled={uploading} onClick={()=>{setLogoError("");change({logo:null});}}>Remove Logo</button></div></div>}
    {value.logo&&value.logoScreening!==1&&<p>Replace your logo to check it before it appears publicly.</p>}
    {logoError&&<p role="alert">{logoError}</p>}
    {uploading&&<p role="status">Checking your logo...</p>}
    <small>JPEG, PNG, or WebP. Maximum 5 MB.</small></section>
  </section></div>;
}
