/* eslint-disable @next/next/no-img-element -- Private media requires same-origin session cookies and bypasses image optimization. */
"use client";
import {safeWebsiteContent} from "@/lib/domain/website";
import { useEffect, useRef, useState } from "react";
import type { Business, Offering, WebsiteContent } from "@/lib/core/model";
import { api, imageUpload, registerDraftFlush, query } from "./api";
import { DraftSaver } from "@/lib/domain/draft-save";
import { SiteView, PAGE_COLORS, CURATED_COMPONENT_COLORS, TRIM_COLORS,type SiteData } from "./SiteView";
export function Builder({ business, offerings, design,onDraftChange }: {
    business: Business;
    offerings: Offering[];
    design: boolean;
    onDraftChange?:()=>void;
}) {
    const [value, setValue] = useState<WebsiteContent>(business.draft), [state, setState] = useState("Saved"), [error, setError] = useState(""), [retry, setRetry] = useState(0);
    const [projection,setProjection]=useState<SiteData|null>(null),[previewError,setPreviewError]=useState("");
    useEffect(()=>{let live=true;void query<SiteData>("preview-site",{businessId:business.id}).then(site=>{if(live){setProjection(site);setPreviewError("");}}).catch(e=>{if(live)setPreviewError(e.message);});return()=>{live=false;};},[business.id,offerings,retry]);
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
                await saver.save(value);
                if (current === generation.current) {
                    dirty.current = false;
                    setState("Saved");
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
                    setState("Saved");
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
    const change = (update: Partial<WebsiteContent>) => (onDraftChange?.(),setState("Saving..."), setValue(current => ({ ...current, ...update })));
    return <div className="builder-layout"><div className="builder-toolbar"><span aria-live="polite" className="save-state">{state}</span>{error && <div role="alert"><p>{error}</p><button type="button" onClick={() => setRetry(v => v + 1)}>Retry save</button></div>}</div><section className="preview-panel" aria-label="Website browser preview"><div className="preview-url">{business.slug}.jobfray.com</div><div className="preview-scroll" tabIndex={0} aria-label="Scrollable website preview">{projection&&projection.id===business.id?<SiteView preview availabilityRevision={business.revision} site={{...projection,content:safeWebsiteContent(value,business.address)}}/>:previewError?<div role="alert"><p>{previewError}</p><button type="button" onClick={()=>setRetry(v=>v+1)}>Reload preview</button></div>:<p role="status">Loading website preview...</p>}</div></section><section className="editor-panel stack" aria-label="Website customization"><div className="section-heading"><h2>{design ? "Website design" : "Website content"}</h2></div>

    {design && <>
      {([["page", PAGE_COLORS, "Page"], ["components", CURATED_COMPONENT_COLORS, "Components"], ["trim", TRIM_COLORS, "Headers and trim"]] as const).map(([key, colors, label]) => <fieldset key={key}><legend>{label} color reel</legend><div className="color-reel">{colors.map((color, index) => <button key={color} type="button" aria-label={`${label} color ${index + 1}`} aria-pressed={key==="components"?value.theme.componentColor===color:value.theme[key] === index} style={{ backgroundColor: color }} onClick={() => change({ theme: { ...value.theme, ...(key==="components"?{componentColor:color}:{[key]:index}) } })}/>)}</div></fieldset>)}
      <label>Button style<select value={value.theme.button} onChange={e => change({ theme: { ...value.theme, button: e.target.value as WebsiteContent["theme"]["button"] } })}><option value="SOFT">Soft corners</option><option value="ROUND">Rounded</option><option value="SQUARE">Square</option></select></label>
      <label>Letter style<select value={value.theme.letters} onChange={e => change({ theme: { ...value.theme, letters: Number(e.target.value) } })}>{["Modern", "Editorial", "Clear", "Friendly", "Classic"].map((v, i) => <option value={i} key={v}>{v}</option>)}</select></label>
    </>}
    <details><summary>Website wording</summary><div className="stack">    <label>Headline<input value={value.headline} maxLength={120} onChange={e => change({ headline: e.target.value })}/></label>
    <label>Business story<textarea value={value.description} maxLength={3000} rows={5} onChange={e => change({ description: e.target.value })}/></label>
</div></details>
    <section className="stack"><h3>Business logo</h3><label>Upload Logo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setError("");try{const logo=await imageUpload(file,business.id,"BUSINESS");change({logo});}catch(err){setError((err as Error).message);}finally{e.target.value="";}}}/></label><small>JPEG, PNG, or WebP. Maximum 5 MB.</small><small>Do not include phone numbers, email addresses, street addresses, QR codes, or external booking instructions.</small>
    {value.logo&&<div><img className="business-logo" src={"/media/"+value.logo} alt="Business logo" width={160} height={160}/><button type="button" onClick={()=>change({logo:null})}>Remove logo</button></div>}
    {value.gallery.length>0&&<details><summary>Select a logo from historical images</summary><div className="photo-grid">{value.gallery.map(id=><button type="button" key={id} onClick={()=>change({logo:id})} aria-label="Use this image as business logo"><img src={"/media/"+id} alt="Historical business image" width={160} height={110}/></button>)}</div></details>}</section>
  </section></div>;
}
