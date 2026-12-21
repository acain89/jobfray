/* eslint-disable @next/next/no-img-element -- Private media requires same-origin session cookies and bypasses image optimization. */
"use client";
import {WorkspaceIcon,type WorkspaceIconName} from "./WorkspaceIcon";
import { WorkerJobs } from "./WorkerJobs";
import { WorkerReviews } from "./WorkerReviews";
import { QuoteDashboard } from "./QuoteDashboard";
import { CustomerSafety } from "./CustomerSafety";
import { websiteUrl } from "@/lib/domain/website";

import { useEffect, useState,useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { workspace } from "@/lib/core/business";
import type { Offering, Resource } from "@/lib/core/model";
import { api, appSession, query, flushDraft } from "./api";
import { PublicGeography } from "./PublicGeography";
import { WorkerDetails } from "./WorkerDetails";
import { ProfileForm, ResourceForm, OfferingForm } from "./ManagementForms";
import { PushControls } from "./PushControls";
import { Onboarding } from "./Onboarding";
import { Builder } from "./Builder";
type Workspace = Awaited<ReturnType<typeof workspace>>;
const tabs = ["Upcoming Jobs", "Quote Requests", "Job History", "Edit Website", "Business Settings", "Share Website"];
const tabIcons:Record<string,WorkspaceIconName>={"Upcoming Jobs":"calendar","Quote Requests":"quote","Job History":"history","Edit Website":"edit","Business Settings":"settings","Share Website":"share"};
export function Dashboard() {
    const router = useRouter();
    const [counts,setCounts]=useState<{upcoming:number;unanswered:number}|null>(null),[design,setDesign]=useState(true);
    const navigationLock=useRef(false),[navigating,setNavigating]=useState(false);
    const change=async(name:string)=>{if(navigationLock.current)return;navigationLock.current=true;setNavigating(true);try{await flushDraft();if(!await load())return;setTab(name);setMessage("");setError("");}catch(e){setError((e as Error).message);}finally{navigationLock.current=false;setNavigating(false);}};
    const [guided,setGuided] = useState<boolean | null>(null);
    const [notificationBusy,setNotificationBusy]=useState(false);
    const [safetyOpen,setSafetyOpen]=useState(false);
    const [data, setData] = useState<Workspace | null>(null), [tab, setTab] = useState("Upcoming Jobs"), [error, setError] = useState(""), [message, setMessage] = useState(""), [editing, setEditing] = useState<Offering | null>(null), [pool, setPool] = useState<Resource | null|undefined>(undefined), [sandbox, setSandbox] = useState(false), [origin, setOrigin] = useState(""), [ready, setReady] = useState<string[] | null>(null);
    const load = async () => {
        try {
            setData(await query<Workspace>("worker-workspace"));
            setError("");return true;
        }
        catch (e) {
            setError((e as Error).message);if(/sign in|session.*expired/i.test((e as Error).message))setData(null);return false;
        }
    };
    useEffect(()=>{const expired=()=>{setData(null);setError("Your session expired. Sign in to continue.");};window.addEventListener("jobfray-session-expired",expired);return()=>window.removeEventListener("jobfray-session-expired",expired);},[]);
    useEffect(() => {
        let cancelled = false;
        void appSession().then(async (s) => {
            if (cancelled)
                return;
            setSandbox(s.sandbox);
            setOrigin(window.location.origin);
            if (!s.available) {
                setError(s.sandbox?"Application persistence is not connected. Use the documented local sandbox to review the working application.":"Your workspace is temporarily unavailable. Please try again.");
                return;
            }
            await load();
        });
        return () => { cancelled = true; };
    }, []);
    const act = async (op: string, payload: unknown) => {
        setError("");
        setMessage("");
        try {
            await api(op, payload);
            setMessage("Saved successfully.");
            await load();
        }
        catch (e) {
            setError((e as Error).message);if(/sign in|session.*expired/i.test((e as Error).message))setData(null);
        }
    };
    if (!data)
        return <section className="auth-panel"><h1>Your business workspace</h1>{error ? <p role="alert">{error}</p> : <p>Loading your workspace...</p>}<Link href="/login">Sign in</Link></section>;
    if (!data.business || guided === true || guided === null && data.account.onboarding?.businessId === data.business.id && !data.account.onboarding.completedAt) return <div className="workspace-ui workspace-onboarding"><Onboarding onExit={() => { setGuided(false); void load(); }}/></div>;
    const b = data.business, url = b ? websiteUrl(b.slug,sandbox?origin:undefined) : "";
    return <div className="dashboard workspace-ui"><div className="dashboard-heading workspace-heading"><div><p className="workspace-eyebrow">Business dashboard</p><h1>{b?.name ?? "Welcome to JobFray"}</h1><p className="workspace-publication"><span className={"workspace-dot dot-"+b.status.toLowerCase()} aria-hidden="true"/>{b.status==="PUBLISHED"?"Website published":b.status==="SUSPENDED"?"Website suspended":"Website unpublished / saved draft"}</p></div><div className="actions"><button type="button" aria-label="Sign out" onClick={async()=>{try{await api("logout");setData(null);router.push("/login");}catch(e){setError((e as Error).message);}}}><WorkspaceIcon name="logout"/><span>Sign out</span></button></div></div>
    {sandbox && <div className="sandbox-banner">Local sandbox / synthetic data only / payments and delivery are simulated. <Link href="/sandbox/inbox">Local inbox</Link></div>}
    {data.account.onboarding && !data.account.onboarding.completedAt && data.account.onboarding.businessId === b?.id && <aside className="notice"><p>Your website setup is saved and not yet complete.</p><button type="button" onClick={() => setGuided(true)}>Resume website setup</button></aside>}
    {error && <p role="alert" className="error-text">{error}</p>}{message && <p role="status">{message}</p>}
    {!b ? <ProfileForm business={null} onSaved={() => void load()}/> : <>
      {b.status==="PUBLISHED"&&<Link className="button dashboard-website-link" href={url} target="_blank" rel="noopener noreferrer"><WorkspaceIcon name="external"/><span>View My Website</span></Link>}
      <nav className="dashboard-tabs" aria-label="Dashboard sections">{tabs.map((name,index)=>{const count=counts&&name==="Upcoming Jobs"?counts.upcoming:counts&&name==="Quote Requests"?counts.unanswered:null;return <button key={name} type="button" className={"workspace-tile tile-"+index} disabled={navigating} aria-pressed={tab===name} aria-label={name+(count!==null?" ("+count+")":"")} onClick={()=>void change(name)}><span className="workspace-tile-icon"><WorkspaceIcon name={tabIcons[name]??"calendar"}/></span><span className="workspace-tile-label">{name}</span>{count!==null&&<span className="workspace-counter" aria-hidden="true"><span className="sr-only"> (</span>{count}<span className="sr-only">)</span></span>}</button>;})}</nav>
      <div className="dashboard-account-link"><Link href="/recover"><WorkspaceIcon name="user"/>Account / Password</Link></div>
      {tab==="Upcoming Jobs"&&<WorkerJobs businessId={b.id} history={false} offerings={data.offerings} onCounts={setCounts}/>}
      {tab==="Job History"&&<><WorkerJobs businessId={b.id} history={true} offerings={data.offerings} onCounts={setCounts}/><WorkerReviews businessId={b.id}/></>}
      {tab==="Quote Requests"&&<QuoteDashboard businessId={b.id} onChanged={()=>{void query<import("./WorkerJobs").WorkerFeed>("worker-jobs",{businessId:b.id}).then(v=>setCounts(v.counts)).catch(e=>setError((e as Error).message));}}/>}
      {tab==="Edit Website"&&<section className="stack"><h2>Edit Website</h2><div className="actions"><button aria-pressed={!design} onClick={()=>setDesign(false)}>Content</button><button aria-pressed={design} onClick={()=>setDesign(true)}>Design</button><button onClick={()=>void change("Business Settings")}>Manage services</button></div><Builder key={b.id} business={b} offerings={data.offerings} design={design}/></section>}
      <section hidden={tab!=="Business Settings"} className="stack"><h2>Business Settings</h2><PublicGeography key={"geo-"+b.revision} business={b} offerings={data.offerings} onSaved={()=>{setMessage("Service area saved.");void load();}}/><details><summary>Private business information and declarations</summary><ProfileForm business={b} onSaved={()=>void load()}/><WorkerDetails key={"worker-"+b.revision} business={b} onSaved={()=>void load()}/></details>
      <details><summary>Services, pricing and fulfillment</summary><div className="pills">{data.offerings.map(o=><button key={o.id} onClick={()=>setEditing(o)}>{o.name}{o.active?"":" (inactive)"}</button>)}</div><button onClick={()=>setEditing(null)}>New service</button><OfferingForm key={editing?.id??"new"} business={b} resources={data.resources} offering={editing} onSaved={()=>{setEditing(null);void load();}}/></details>
      <details><summary>{b.schedulingResourceId?"Appointment schedule and business hours":"Hours, buffers and appointment capacity"}</summary>{!b.schedulingResourceId&&<div className="pills">{data.resources.map(r=><button key={r.id} onClick={()=>setPool(r)}>{r.name} / capacity {r.capacity}</button>)}</div>}{!b.schedulingResourceId&&<button onClick={()=>setPool(null)}>New shared resource</button>}<ResourceForm key={pool?.id??(pool===null?"new":b.schedulingResourceId??data.resources[0]?.id??"new")} business={b} offerings={data.offerings} hasStorefront={data.offerings.some(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("STOREFRONT")))} resource={pool===undefined?data.resources.find(r=>r.id===b.schedulingResourceId)??data.resources[0]??null:pool} onSaved={()=>{setPool(undefined);void load();}}/></details>
      <details className="card stack"><summary>Notifications</summary><p>Booking and quote emails: {data.account.email}</p><label className="check"><input type="checkbox" checked={b.pushEnabled} disabled={notificationBusy} onChange={async e => {const enabled=e.target.checked,previous=data;setNotificationBusy(true);setData({...data,business:{...b,pushEnabled:enabled}});try{await api("notification-settings",{businessId:b.id,pushEnabled:enabled});await load();}catch(error){setData(previous);setError((error as Error).message);}finally{setNotificationBusy(false);}}}/>Push notifications for this business</label><PushControls businessId={b.id} publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""}/></details>
      <details onToggle={event=>setSafetyOpen(event.currentTarget.open)}><summary>Blocked customers</summary>{tab==="Business Settings"&&safetyOpen&&<CustomerSafety businessId={b.id} requests={[]}/>}</details>
      <details className="card stack"><summary>Publication controls</summary><p role="status">{b.status === "PUBLISHED" ? (JSON.stringify(b.draft) === JSON.stringify(b.published) ? "Your saved website is published." : "You have saved draft changes that are not published.") : "Your website is a saved draft and is not published."}</p><button onClick={async () => {
                try {
                    const result = await query<{
                        errors: string[];
                    }>("readiness");
                    setReady(result.errors);
                }
                catch (e) {
                    setError((e as Error).message);if(/sign in|session.*expired/i.test((e as Error).message))setData(null);
                }
            }}>Check publication readiness</button>{ready && <div role="status">{ready.length ? <ul>{ready.map(v => <li key={v}>{v}</li>)}</ul> : <p>Your website is ready to publish.</p>}</div>}
        <div className="actions"><button className="button" onClick={() => void act("publish", { businessId: b.id })} disabled={b.status === "SUSPENDED"}>Publish current saved draft</button><button onClick={() => void act("unpublish", { businessId: b.id })}>Unpublish</button><Link href={url}>View published website</Link></div>
        {b.status === "SUSPENDED" && <p role="alert">Suspended: {b.suspensionReason}</p>}
</details></section>
      <section hidden={tab!=="Share Website"} className="card stack"><h2>Share Website</h2>{b.status!=="PUBLISHED"?<p>Your website is not published. Review publication controls in Business Settings.</p>:<>
        <div className="print-card"><h3>{b.name}</h3><p className="share-url">{url}</p><img src="/api/qr" width={260} height={260} alt="QR code for this business website"/><p>Independent local services</p></div>
        <div className="actions"><button onClick={async () => {
                try {
                    await navigator.clipboard.writeText(url);
                    setMessage("Website link copied.");
                }
                catch {
                    setError("Copy the website URL shown above.");
                }
            }}>Copy link</button><button onClick={async () => {
                if (navigator.share)
                    await navigator.share({ title: b.name, url }).catch(() => { });
                else
                    setMessage("Use Copy link to share this website.");
            }}>Share website</button><button onClick={() => window.print()}>Print QR presentation</button></div></>}
      </section>

    </>}
  </div>;
}
