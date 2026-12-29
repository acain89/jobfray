import {CURATED_COMPONENT_COLORS} from "../domain/website-presentation";
import {HISTORICAL_COMPONENT_COLORS} from "../domain/website-colors";
import {serviceCategory} from "../domain/service-categories";
import { normalizeSlug } from "../domain/website";
import { servicePrice } from "../domain/service-catalog";
import { businessMode, fulfillment, integer, keys, parseBusinessModes, parseFulfillments, record } from "../domain/validation";
import type { Business, Hours, ModeConfig, Offering, Price, Selection, WebsiteContent } from "./model";
export class AppError extends Error {
    constructor(message: string, public status = 400) { super(message); }
}
export function string(value: unknown, max = 200, required = true, label?:string): string {
    if (typeof value !== "string" || value.length > max || (required && !value.trim()) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))
        throw new AppError(label?(typeof value!=="string"||!value.trim()?"Enter "+label+".":"Check "+label+"."):"Invalid text field");
    return value.trim();
}
export function number(value: unknown, min: number, max: number): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
        throw new AppError("Number outside allowed range");
    return value;
}
export function whole(value: unknown, min = 1, max = 1000000): number { return number(integer(value, min), min, max); }
export function email(value: unknown): string {
    let result:string;try{result=string(value,254).toLowerCase();}catch{throw new AppError("Enter a valid email address.");}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
        throw new AppError("Enter a valid email address.");
    return result;
}
export function phone(value: unknown): string {
    let result:string;try{result=string(value,32).replace(/[ ().-]/g,"");}catch{throw new AppError("Enter a valid phone number.");}
    if (/^[2-9]\d{2}[2-9]\d{6}$/.test(result)) result = "+1" + result;
    else if (/^1[2-9]\d{2}[2-9]\d{6}$/.test(result)) result = "+" + result;
    if (!/^\+[1-9]\d{7,14}$/.test(result) || result.startsWith("+1") && !/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(result))
        throw new AppError("Enter a valid phone number.");
    return result;
}
export function list(value: unknown, max: number): unknown[] {
    if (!Array.isArray(value) || value.length > max)
        throw new AppError("Invalid list");
    return value;
}
export function ids(value: unknown, max = 12): string[] { return list(value, max).map(v => string(v, 80)); }
export function bool(value: unknown): boolean {
    if (typeof value !== "boolean")
        throw new AppError("Expected true or false");
    return value;
}
export function content(input: unknown): WebsiteContent {
    const v = record(input);
    keys(v, ["headline", "description", "gallery", "testimonials", "theme", "logo", "logoScreening"]);
    const t = record(v.theme);
    keys(t, ["page", "components", "trim", "button", "letters", "componentColor"]);
    if (!["ROUND", "SOFT", "SQUARE"].includes(String(t.button)))
        throw new AppError("Invalid button style");
    if(t.componentColor!==undefined&&![...CURATED_COMPONENT_COLORS,...HISTORICAL_COMPONENT_COLORS].includes(String(t.componentColor)))throw new AppError("Invalid component color");
    return { ...(v.logoScreening===1?{logoScreening:1 as const}:{}), ...(v.logo!==undefined?{logo:v.logo===null?null:string(v.logo,80)}:{}), headline: string(v.headline, 120, false), description: string(v.description, 3000, false), gallery: ids(v.gallery),
        testimonials: list(v.testimonials, 6).map(item => {
            const r = record(item);
            keys(r, ["name", "text", "genuine"]);
            if (r.genuine !== true)
                throw new AppError("Unsupported website content");
            return { name: string(r.name, 80), text: string(r.text, 500), genuine: true };
        }),
        theme: { ...(t.componentColor!==undefined?{componentColor:String(t.componentColor)}:{}), page: whole(t.page, 0, 19), components: whole(t.components, 0, 19), trim: whole(t.trim, 0, 19), letters: whole(t.letters, 0, 4), button: t.button as WebsiteContent["theme"]["button"] } };
}
export function hours(input: unknown): Hours {
    const v = record(input);
    keys(v, ["weekly", "exceptions", "blocked", "appointments", "startIntervalMinutes"]);
    const parse = (input: unknown, dates: boolean) => {
        const obj = record(input);
        if (Object.keys(obj).length > (dates ? 60 : 7))
            throw new AppError("Too many windows");
        return Object.fromEntries(Object.entries(obj).map(([key, values]) => {
            if (dates ? !/^\d{4}-\d{2}-\d{2}$/.test(key) || !Number.isFinite(Date.parse(key)) || new Date(key).toISOString().slice(0, 10) !== key : !/^[0-6]$/.test(key))
                throw new AppError("Invalid calendar day");
            const windows = list(values, 8).map(item => {
                const w = record(item);
                keys(w, ["start", "end"]);
                const start = whole(w.start, 0, 1439), end = whole(w.end, 1, 1440);
                if (start >= end)
                    throw new AppError("Window end must follow start");
                return { start, end };
            }).sort((a, b) => a.start - b.start);
            if (windows.some((w, i) => i > 0 && w.start < windows[i - 1]!.end))
                throw new AppError("Operating windows overlap");
            return [key, windows];
        }));
    };
    return { ...(v.startIntervalMinutes===undefined?{}:{startIntervalMinutes:whole(v.startIntervalMinutes,1,1440)}),...(v.appointments===undefined?{}:{appointments:appointmentStarts(v.appointments)}), weekly: parse(v.weekly, false), exceptions: parse(v.exceptions, true), blocked: list(v.blocked, 100).map(item => {
            const b = record(item);
            keys(b, ["start", "end"]);
            const start = string(b.start, 30), end = string(b.end, 30);
            const valid=(value:string)=>/^\d{4}-\d{2}-\d{2}T(?:(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?|24:00(?::00(?:\.0{1,3})?)?)Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value.slice(0,10)+"T00:00:00Z").toISOString().slice(0,10)===value.slice(0,10);
            if (!valid(start) || !valid(end) || !(Date.parse(start) < Date.parse(end)))
                throw new AppError("Blocked periods require increasing UTC dates");
            return { start, end };
        }) };
}
function price(input: unknown): Price {
    const v = record(input);
    if (v.kind === "ESTIMATED" || v.kind === "QUOTE_REQUIRED") return servicePrice(v);
    if (v.kind === "VARIABLE") {
        keys(v, ["kind"]);
        return { kind: "VARIABLE" };
    }
    keys(v, ["kind", "cents"]);
    if (typeof v.kind !== "string" || !["FIXED", "STARTING", "PER_PERSON", "PER_NIGHT", "HOURLY", "DAILY", "FREE"].includes(v.kind))
        throw new AppError("Invalid price type");
    const cents = integer(v.cents);
    if (v.kind === "FREE" && cents !== 0)
        throw new AppError("Free pricing must be zero");
    return { kind: v.kind as Exclude<Price["kind"], "VARIABLE" | "ESTIMATED" | "QUOTE_REQUIRED">, cents };
}
export function configuration(input: unknown): ModeConfig {
    const v = record(input), mode = businessMode(v.mode), p = price(v.price);
    const base = { mode, price: p, fulfillments: [...parseFulfillments(v.fulfillments)], radiusMiles: number(v.radiusMiles, 0, 500) };
    const common = ["mode", "price", "fulfillments", "radiusMiles"];
    const allowed = mode === "RENTAL" ? ["HOURLY", "DAILY"] : mode === "SERVICE" ? ["FIXED", "ESTIMATED", "QUOTE_REQUIRED", "STARTING", "VARIABLE"] : mode === "RESERVATION" ? ["FIXED", "PER_PERSON", "PER_NIGHT", "FREE"] : ["VARIABLE"];
    if (!allowed.includes(p.kind))
        throw new AppError("Price type is not applicable to this mode");
    if (base.fulfillments.includes("MOBILE") && base.radiusMiles <= 0)
        throw new AppError("Mobile fulfillment requires a service radius");
    switch (mode) {
        case "QUOTE":
            keys(v, common);
            return { ...base, mode };
        case "SERVICE":
            keys(v, [...common, "durationMinutes", "bufferBefore", "bufferAfter", "noticeMinutes"]);
            return { ...base, mode, durationMinutes: whole(v.durationMinutes, 15, 1440), bufferBefore: whole(v.bufferBefore, 0, 1440), bufferAfter: whole(v.bufferAfter, 0, 1440), noticeMinutes: whole(v.noticeMinutes, 0, 43200) };
        case "RENTAL":
            keys(v, [...common, "minimumUnits", "turnaroundMinutes", "noticeMinutes"]);
            return { ...base, mode, minimumUnits: whole(v.minimumUnits, 1, 720), turnaroundMinutes: whole(v.turnaroundMinutes, 0, 1440), noticeMinutes: whole(v.noticeMinutes, 0, 43200) };
        case "RESERVATION": {
            keys(v, [...common, "capacityUnit", "interval", "slotMinutes", "minimumParty", "maximumParty", "noticeMinutes", "arrivalInstructions"]);
            if (v.capacityUnit !== "SPACE" && v.capacityUnit !== "PERSON" || v.interval !== "SLOT" && v.interval !== "MULTIDAY")
                throw new AppError("Invalid reservation capacity or interval");
            const minimumParty = whole(v.minimumParty, 1, 10000), maximumParty = whole(v.maximumParty, minimumParty, 10000);
            if (p.kind === "PER_NIGHT" && v.interval !== "MULTIDAY")
                throw new AppError("Per-night pricing requires multi-day reservations");
            return { ...base, mode, capacityUnit: v.capacityUnit, interval: v.interval, slotMinutes: whole(v.slotMinutes, 15, 1440), minimumParty, maximumParty, noticeMinutes: whole(v.noticeMinutes, 0, 43200), arrivalInstructions: string(v.arrivalInstructions, 500, false) };
        }
    }
}
export function offering(input: unknown, businessId: string, id: string): Offering {
    const v = record(input);
    keys(v, ["name", "description", "photos", "active", "resourceId", "configurations", "catalogVersion"]);
    const configurations = list(v.configurations, 4).map(configuration);
    if (!configurations.length || new Set(configurations.map(c => c.mode)).size !== configurations.length)
        throw new AppError("Select unique offering modes");
    if (configurations.some(c => c.mode !== "QUOTE") && typeof v.resourceId !== "string")
        throw new AppError("Scheduled offerings need a shared capacity pool");
    if (v.catalogVersion !== undefined && v.catalogVersion !== 2) throw new AppError("Invalid service catalog version");
    if (v.catalogVersion === 2) {
        if (configurations.length !== 1 || configurations[0]?.mode !== "SERVICE") throw new AppError("New offerings must be services");
        servicePrice(configurations[0].price);
    }
    return { ...(v.catalogVersion === 2 ? { catalogVersion: 2 as const } : {}), id, businessId, name: string(v.name, 120,true,"a service name"), description: string(v.description??"", 2000, false), photos: ids(v.photos, 8), active: bool(v.active), resourceId: v.resourceId === null ? null : string(v.resourceId, 80), configurations };
}
export function profile(input: unknown,historical=false): Pick<Business, "name" | "slug" | "category" | "description" | "email" | "phone" | "address" | "addressPublic" | "city" | "zip" | "latitude" | "longitude" | "timeZone" | "modes" | "directory"> {
    const v = record(input);
    keys(v, ["name", "slug", "category", "description", "email", "phone", "address", "addressPublic", "city", "zip", "latitude", "longitude", "timeZone", "modes", "directory"]);
    if(v.directory!==undefined)bool(v.directory);
    const slug = normalizeSlug(string(v.slug,40,true,"your website address"));
    const timeZone = string(v.timeZone,80,true,"your time zone");
    try{new Intl.DateTimeFormat("en-US",{timeZone}).format(0);}catch{throw new AppError("Choose a valid time zone.");}
    const zip = string(v.zip,5,true,"a five-digit ZIP code");
    if (!/^\d{5}$/.test(zip))
        throw new AppError("Enter a five-digit ZIP code");
    return { name: string(v.name, 120,true,"your business name"), slug, category: historical?string(v.category,100):serviceCategory(v.category), description: string(v.description??"", 3000, false), email: email(v.email), phone: phone(v.phone), address: string(v.address, 250,true,"your operating address"), addressPublic: bool(v.addressPublic), city: string(v.city, 100,true,"your city"), zip, latitude: number(v.latitude, -90, 90), longitude: number(v.longitude, -180, 180), timeZone, modes: [...parseBusinessModes(v.modes)], directory: historical ? bool(v.directory) : true };
}
export function selection(input: unknown): Selection {
    const v = record(input);
    keys(v, ["businessId", "offeringId", "mode", "fulfillment", "quantity", "partySize", "startLocal", "endLocal", "ambiguity", "endAmbiguity", "contact", "photos"]);
    const c = record(v.contact);
    keys(c, ["name", "phone", "address", "notes","email"]);
    if (v.ambiguity !== "REJECT" && v.ambiguity !== "EARLIER" && v.ambiguity !== "LATER")
        throw new AppError("Invalid DST selection");
    if(v.endAmbiguity!==undefined&&v.endAmbiguity!=="REJECT"&&v.endAmbiguity!=="EARLIER"&&v.endAmbiguity!=="LATER")throw new AppError("Invalid end-time DST selection");
    const mode = businessMode(v.mode);
    return { businessId: string(v.businessId, 80), offeringId: string(v.offeringId, 80), mode, fulfillment: fulfillment(v.fulfillment), quantity: whole(v.quantity, 1, 10000), partySize: whole(v.partySize, 1, 10000), startLocal: string(v.startLocal, 16, false), endLocal: string(v.endLocal, 16, false), ambiguity: v.ambiguity, endAmbiguity:(v.endAmbiguity??v.ambiguity) as Selection["ambiguity"],
        contact: { ...(c.email===undefined?{}:{email:email(c.email)}), name: string(c.name, 100,true,"your name"), phone: phone(c.phone), address: string(c.address, 250, false), notes: string(c.notes, mode === "QUOTE" ? 200 : 1000, false) }, photos: ids(v.photos, mode === "QUOTE" ? 3 : 0) };
}

export function appointmentStarts(input:unknown):import("./model").AppointmentStarts {
 const v=record(input);keys(v,["version","weekly","noticeMinutes"]);if(v.version!==1)throw new AppError("Unsupported appointment schedule");
 const weekly=record(v.weekly);if(Object.keys(weekly).length>7)throw new AppError("Choose valid appointment days");
 return {version:1,noticeMinutes:whole(v.noticeMinutes,0,43200),weekly:Object.fromEntries(Object.entries(weekly).map(([key,value])=>{
  if(!/^[0-6]$/.test(key))throw new AppError("Choose valid appointment days");const d=record(value);keys(d,["first","count","spacing"]);
  if(typeof d.spacing!=="number"||!Number.isInteger(d.spacing)||d.spacing<1||d.spacing>1440)throw new AppError("Choose appointment spacing between 1 minute and 24 hours.");
  const first=whole(d.first,0,1439),count=whole(d.count,1,96),spacing=whole(d.spacing,1,1440);
  if(first+(count-1)*spacing>=1440)throw new AppError("Appointment starts must fit within the same day. Use fewer times or shorter spacing.");
  return [key,{first,count,spacing}];
 }))};
}

export function legacyScheduling(input:unknown):import("./model").LegacyScheduling {
 const v=record(input);keys(v,["adoptedAt","services"]);const at=string(v.adoptedAt,40);if(!Number.isFinite(Date.parse(at)))throw new AppError("Invalid scheduling history");
 return {adoptedAt:at,services:list(v.services,1000).map(input=>{const s=record(input);keys(s,["offeringId","resourceId","durationMinutes","bufferBefore","bufferAfter","noticeMinutes"]);return {offeringId:string(s.offeringId,80),resourceId:s.resourceId===null?null:string(s.resourceId,80),durationMinutes:whole(s.durationMinutes,15,1440),bufferBefore:whole(s.bufferBefore,0,1440),bufferAfter:whole(s.bufferAfter,0,1440),noticeMinutes:whole(s.noticeMinutes,0,43200)};})};
}
