"use client";
let currentCsrf = "";
let draftFlush: (() => Promise<void>) | undefined;
export function registerDraftFlush(callback: (() => Promise<void>) | undefined) { draftFlush = callback; }
export async function flushDraft(){if(draftFlush)await draftFlush();}
export interface AppSession { available: boolean; signedIn?: boolean; sandbox: boolean; bot?: { required: boolean; siteKey: string | null }; csrf: string }
let pendingSession: Promise<AppSession> | undefined;
const object = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
export async function readApplicationResponse(response: Response): Promise<unknown> {
    let data: unknown;
    try { data = await response.json(); }
    catch { throw new Error(response.status === 429 ? "Too many requests. Wait a moment and try again." : "JobFray could not complete this request. Please try again shortly."); }
    if (!response.ok) throw new Error(object(data) && typeof data.error === "string" && data.error ? data.error : "Your request could not be completed. Please try again.");
    return data;
}
const connectionError = () => { throw new Error("Unable to connect to JobFray. Check your connection and try again."); };
async function loadSession(): Promise<AppSession> {
    const response = await fetch("/api/core?op=session", { cache: "no-store" }).catch(connectionError);
    const data = await readApplicationResponse(response);
    if (!object(data) || typeof data.available !== "boolean" || typeof data.sandbox !== "boolean" || typeof data.csrf !== "string" || !data.csrf) throw new Error("Your secure session could not be initialized. Please refresh and try again.");
    currentCsrf = data.csrf;
    const bot = data.bot;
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
    const r = await fetch("/api/core", { method: "POST", keepalive, headers: { "Content-Type": "application/json", "x-csrf-token": currentCsrf }, body }).catch(connectionError);
    if(r.status===401&&typeof window!=="undefined")window.dispatchEvent(new Event("jobfray-session-expired"));
    const result = await readApplicationResponse(r);
    if (object(result) && typeof result.csrf === "string")
        currentCsrf = result.csrf;
    return result as T;
}
export async function query<T>(op: string, parameters: Record<string, string> = {}): Promise<T> {
    const r = await fetch("/api/core?op=" + encodeURIComponent(op) + "&" + new URLSearchParams(parameters), { cache: "no-store" }), v = await r.json();
    if(r.status===401&&typeof window!=="undefined")window.dispatchEvent(new Event("jobfray-session-expired"));
    if (!r.ok)
        throw new Error(v.error ?? "Unable to load");
    return v as T;
}
export async function imageUpload(file: File, businessId: string, kind: "BUSINESS" | "QUOTE", capability = "", purpose?:"LOGO"): Promise<string> {
    if (file.size > 5 * 1024 * 1024)
        throw new Error("Images must be 5 MB or smaller");
    if (!currentCsrf)
        await appSession();
    const bytes = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(new Error("Could not read this image")); reader.readAsDataURL(file); });
    const r = await fetch("/api/media", { method: "POST", headers: { "Content-Type": "application/json", "x-csrf-token": currentCsrf }, body: JSON.stringify({ businessId, kind, bytes, contentType: file.type, capability, ...(purpose?{purpose}:{}) }) }), v = await r.json();
    if(r.status===401&&typeof window!=="undefined")window.dispatchEvent(new Event("jobfray-session-expired"));
    if (!r.ok)
        throw new Error(v.error ?? "Upload failed");
    return v.id;
}
export const money = (cents: number | null) => cents === null ? "Price arranged directly" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
