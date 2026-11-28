"use client";
let currentCsrf = "";
let draftFlush: (() => Promise<void>) | undefined;
export function registerDraftFlush(callback: (() => Promise<void>) | undefined) { draftFlush = callback; }
export async function flushDraft(){if(draftFlush)await draftFlush();}
export async function appSession(): Promise<{
    available: boolean;
    signedIn?: boolean;
    sandbox: boolean;
    bot?:{required:boolean;siteKey:string|null};
    csrf: string;
}> {
    const r = await fetch("/api/core?op=session", { cache: "no-store" }), data = await r.json();
    if (!r.ok)
        throw new Error(data.error ?? "Unable to connect");
    currentCsrf = data.csrf;
    return data;
}
export async function api<T = Record<string, unknown>>(op: string, data: unknown = {}): Promise<T> {
    if (op !== "autosave" && draftFlush)
        await draftFlush();
    if (!currentCsrf)
        await appSession();
    const body=JSON.stringify({op,data});
    const keepalive=(op==="autosave"||op==="onboarding-save")&&new TextEncoder().encode(body).byteLength<=60000;
    const r = await fetch("/api/core", { method: "POST", keepalive, headers: { "Content-Type": "application/json", "x-csrf-token": currentCsrf }, body });
    const result = await r.json();
    if(r.status===401&&typeof window!=="undefined")window.dispatchEvent(new Event("jobfray-session-expired"));
    if (!r.ok)
        throw new Error(result.error ?? "Unable to complete this request");
    if (result.csrf)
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
export async function imageUpload(file: File, businessId: string, kind: "BUSINESS" | "QUOTE", capability = ""): Promise<string> {
    if (file.size > 5 * 1024 * 1024)
        throw new Error("Images must be 5 MB or smaller");
    if (!currentCsrf)
        await appSession();
    const bytes = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(new Error("Could not read this image")); reader.readAsDataURL(file); });
    const r = await fetch("/api/media", { method: "POST", headers: { "Content-Type": "application/json", "x-csrf-token": currentCsrf }, body: JSON.stringify({ businessId, kind, bytes, contentType: file.type, capability }) }), v = await r.json();
    if(r.status===401&&typeof window!=="undefined")window.dispatchEvent(new Event("jobfray-session-expired"));
    if (!r.ok)
        throw new Error(v.error ?? "Upload failed");
    return v.id;
}
export const money = (cents: number | null) => cents === null ? "Price arranged directly" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
