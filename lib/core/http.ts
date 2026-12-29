import {publicErrorMessage} from "./public-errors";
import { randomUUID } from "node:crypto";
import { InputError } from "../domain/validation";
import { NextResponse } from "next/server";
import { AppError } from "./validation";
import { secret } from "./security";
import { localSandboxAllowed } from "./configuration";
const prefix = localSandboxAllowed() ? "" : "__Host-";
export const QUOTE_COOKIE=prefix+"jf_quote";
export const REGISTRATION_COOKIE=prefix+"jf_registration";
export const QUOTE_SELECTION_COOKIE=prefix+"jf_quote_selection";
export const REQUEST_BROWSER = prefix + "jf_request_browser";
export const COOKIE = prefix + "jf_session", CSRF = prefix + "jf_csrf", CONFIRMATION = prefix + "jf_confirmation";
export const secure = () => !localSandboxAllowed();
export function response(value: unknown, status = 200) { return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } }); }
export async function body(request: Request, max = 256000): Promise<Record<string, unknown>> {
    if (!request.headers.get("content-type")?.startsWith("application/json"))
        throw new AppError("Use application/json", 415);
    const reader = request.body?.getReader();
    if (!reader)
        throw new AppError("Missing request body");
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
        const next = await reader.read();
        if (next.done)
            break;
        size += next.value.byteLength;
        if (size > max) {
            await reader.cancel();
            throw new AppError("Request too large", 413);
        }
        chunks.push(next.value);
    }
    try {
        const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!value || typeof value !== "object" || Array.isArray(value))
            throw new Error();
        return value as Record<string, unknown>;
    }
    catch {
        throw new AppError("Invalid JSON request");
    }
}
export function cookieValue(request: Request, name: string) { return request.headers.get("cookie")?.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="))?.slice(name.length + 1); }
export function csrf(request: Request,quoteOrigin?:string) {
    const origin = quoteOrigin??process.env.JOBFRAY_PUBLIC_ORIGIN ?? "https://jobfray.com";
    if (request.headers.get("origin") !== new URL(origin).origin || request.headers.get("sec-fetch-site") === "cross-site")
        throw new AppError("Cross-origin request rejected", 403);
    const value = cookieValue(request, CSRF);
    if (!value || value !== request.headers.get("x-csrf-token"))
        throw new AppError("Refresh this page and retry", 403);
}
export function csrfResponse(value: unknown, existing?: string) { const token = existing ?? secret(), r = response({ ...value as object, csrf: token }); r.cookies.set(CSRF, token, { httpOnly: true, secure: secure(), sameSite: "strict", path: "/", maxAge: 7 * 86400 }); return r; }
export function failure(error: unknown) {
    if (error instanceof AppError || error instanceof InputError){
        const status=error instanceof AppError?error.status:400,code="code" in error&&typeof error.code==="string"&&/^[A-Z0-9_]{1,60}$/.test(error.code)?error.code:undefined;
        const message=code?.startsWith("LOCATION_PROVIDER_")?"Unable to check this address. Please try again.":code==="LOCATION_NOT_FOUND"&&/^Service address/.test(error.message)?"Enter a valid service address.":publicErrorMessage(error.message,status);
        if(status>=500)console.error(JSON.stringify({event:"request_failed",reference:randomUUID(),kind:"handled",status,...(code?{code}:{})}));
        const result=response({error:message},status);if(status===429&&"retryAfter"in error&&typeof error.retryAfter==="number"&&Number.isInteger(error.retryAfter)&&error.retryAfter>0&&error.retryAfter<=3600)result.headers.set("Retry-After",String(error.retryAfter));return result;
    }
    const reference = randomUUID();
    const kind=error instanceof Error&&/^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.name)?error.name:"unknown",code=typeof error==="object"&&error&&"code" in error&&typeof error.code==="string"&&/^[A-Z0-9_]{1,60}$/.test(error.code)?error.code:undefined;
    console.error(JSON.stringify({ event: "request_failed", reference, kind: "internal",type:kind,...(code?{code}:{}) }));
    return response({ error: "The request could not be completed. Please retry.", reference }, 500);
}
