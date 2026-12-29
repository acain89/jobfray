"use client";
import {publicErrorMessage} from "@/lib/core/public-errors";
let currentCsrf = "";
let draftFlush: (() => Promise<void>) | undefined;
export function registerDraftFlush(callback: (() => Promise<void>) | undefined) { draftFlush = callback; }
export async function flushDraft(){if(draftFlush)await draftFlush();}
export interface AppSession { available: boolean; signedIn?: boolean; sandbox: boolean; bot?: { required: boolean; siteKey: string | null }; csrf: string }
let pendingSession: Promise<AppSession> | undefined;
const object = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
export class ApplicationResponseError extends Error {constructor(message:string,readonly status:number){super(message);}}
export async function readApplicationResponse(response: Response): Promise<unknown> {
    let data: unknown;
    try { data = await response.json(); }
    catch { throw new Error(response.status === 429 ? "Too many requests. Wait a moment and try again." : "JobFray could not complete this request. Please try again shortly."); }
    if (!response.ok) throw new ApplicationResponseError(object(data) && typeof data.error === "string" && data.error ? publicErrorMessage(data.error,response.status) : "Your request could not be completed. Please try again.",response.status);
    return data;
}
const connectionError = () => { throw new Error("Unable to connect. Please try again."); };
/** Bound GET fetch and body consumption; never replay mutations or clear valid session state. */
async function readRequest<T>(url:string,consume:(response:Response)=>Promise<T>,signal?:AbortSignal):Promise<T>{
    if(signal?.aborted)throw new DOMException("Aborted","AbortError");
    const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener("abort",abort,{once:true});
    const interrupted=new Promise<never>((_resolve,reject)=>controller.signal.addEventListener("abort",()=>reject(new Error("Unable to connect. Please try again.")),{once:true}));
    const timeout=setTimeout(abort,15000);
    try{return await Promise.race([fetch(url,{cache:"no-store",signal:controller.signal}).catch(connectionError).then(response=>{if(controller.signal.aborted)throw new DOMException("Aborted","AbortError");return consume(response);}),interrupted]);}
    finally{clearTimeout(timeout);signal?.removeEventListener("abort",abort);}
}
async function loadSession(): Promise<AppSession> {
    const data = await readRequest("/api/core?op=session",readApplicationResponse);
    if (!object(data) || typeof data.available !== "boolean" || typeof data.sandbox !== "boolean" || typeof data.csrf !== "string" || !data.csrf) throw new Error("Your secure session could not be initialized. Please refresh and try again.");
    currentCsrf = data.csrf;
    const bot = data.bot;
    if(typeof data.signedIn==="boolean"&&typeof window!=="undefined")window.dispatchEvent(new CustomEvent("jobfray-session-ready",{detail:{signedIn:data.signedIn}}));
    return { available: data.available, sandbox: data.sandbox, csrf: data.csrf, ...(typeof data.signedIn === "boolean" ? { signedIn: data.signedIn } : {}), ...(object(bot) && typeof bot.required === "boolean" ? { bot: { required: bot.required, siteKey: typeof bot.siteKey === "string" ? bot.siteKey : null } } : {}) };
}
/** Share only an in-flight bootstrap; mutations are never automatically retried. */
export function appSession(): Promise<AppSession> {
    pendingSession ??= loadSession().finally(() => { pendingSession = undefined; });
    return pendingSession;
}
export async function api<T = Record<string, unknown>>(op: string, data: unknown = {}): Promise<T> {
    if (op !== "autosave" && draftFlush)
        await draftFlush();
    if (!currentCsrf)
        await appSession();
    const body=JSON.stringify({op,data});
    const keepalive=(op==="autosave"||op==="onboarding-save")&&new TextEncoder().encode(body).byteLength<=60000;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),30000);
    const interrupted=new Promise<never>((_resolve,reject)=>controller.signal.addEventListener("abort",()=>reject(new Error("Unable to connect. Check the current status before trying again.")),{once:true}));
    try {
      return await Promise.race([(async()=>{
        const r = await fetch("/api/core", { method: "POST", keepalive, signal:controller.signal, headers: { "Content-Type": "application/json", "x-csrf-token": currentCsrf }, body }).catch(connectionError);
        if(controller.signal.aborted)throw new DOMException("Aborted","AbortError");
        if(r.status===401&&op!=="login"&&typeof window!=="undefined")window.dispatchEvent(new Event("jobfray-session-expired"));
        const result=await readApplicationResponse(r);
        if(controller.signal.aborted)throw new DOMException("Aborted","AbortError");
        if(object(result)&&typeof result.csrf==="string")currentCsrf=result.csrf;
        return result as T;
      })(),interrupted]);
    } finally { clearTimeout(timeout); }

}
export async function query<T>(op: string, parameters: Record<string, string> = {}, signal?:AbortSignal): Promise<T> {
    return readRequest("/api/core?op=" + encodeURIComponent(op) + "&" + new URLSearchParams(parameters),async r=>{
    if(r.status===401&&typeof window!=="undefined")window.dispatchEvent(new Event("jobfray-session-expired"));
    return await readApplicationResponse(r) as T;
    },signal);
}
export async function imageUpload(file: File, businessId: string, kind: "BUSINESS" | "QUOTE", capability = "", purpose?:"LOGO"): Promise<string> {
    if (file.size > 5 * 1024 * 1024)
        throw new Error(purpose==="LOGO"?"Your logo must be 5 MB or smaller.":"Images must be 5 MB or smaller");
    if(purpose==="LOGO"&&!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Please upload a JPEG, PNG, or WebP image.");
    await appSession();
    const bytes = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(new Error("Unable to read this image. Please choose another file.")); reader.readAsDataURL(file); });
    const r = await fetch("/api/media", { method: "POST", headers: { "Content-Type": "application/json", "x-csrf-token": currentCsrf }, body: JSON.stringify({ businessId, kind, bytes, contentType: file.type, capability, ...(purpose?{purpose}:{}) }) }).catch(connectionError);
    if(r.status===401&&typeof window!=="undefined")window.dispatchEvent(new Event("jobfray-session-expired"));
    const v=await readApplicationResponse(r);
    if(!object(v)||typeof v.id!=="string")throw new Error("Unable to upload your image. Please try again.");
    return v.id;
}
export const money = (cents: number | null) => cents === null ? "Price arranged directly" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
