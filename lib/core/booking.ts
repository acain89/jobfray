import {emailDeliveryAllowed} from "./email-recipient";
import {SERVICE_BOOKING_DAYS} from "../domain/scheduling-policy";
import {serviceSchedulingResource} from "./appointment-capacity";
import {CheckoutRecovery} from "./checkout-recovery";
import {reconcileClosureRefunds} from "./appointments";
import {capacity} from "./allocation-capacity";
import {paymentProgress} from "./payment-progress";
import {recordPolicyAcceptance,recordedPolicyAcceptance,bindPolicyPayment,receiptPolicyHref} from "./policy-consent";
import { customerSnapshot } from "./customer-snapshot";
import { receiptAccess, receiptDelivery, assertReceiptIssuance, legacyReceiptExpiry } from "./receipt-capability";
import { GeographicAdmission } from "./geographic-admission";
import {financialFacts,financialTotals} from "../domain/financial-facts";
import { ProviderFailure } from "../integrations/provider-failure";
import { eligibleSlots } from "./availability";
import { CURRENT_APPOINTMENT_DISCLOSURE_VERSION } from "./model";
import { schedulingCapacity } from "./appointment-capacity";
import { appointmentView } from "./appointments";
import { getFreeQuote, confirmQuote } from "./quotes";
import type { QuoteResponse, AcceptedQuote } from "../domain/quotes";
import type { AbuseProtection } from "./abuse";
import { servicePrice as parseServicePrice, servicePriceLabel } from "../domain/service-catalog";
import { QUOTE_UNAVAILABLE } from "../domain/fee-policy";
import { refundAuthorizationAction } from "./refund-authorization";
import { requestCapability } from "./request-capability";
import { randomUUID, createHmac } from "node:crypto";
import type { Repository, Transaction } from "./repository";
import type { Allocation, RequestRecord, Selection, Snapshot } from "./model";
import type { BusinessId, OfferingId } from "../domain/types";
import type { Geocoder, PaymentAdapter } from "./providers";
import { AppError, selection, string } from "./validation";
import { hash, rateLimit, enqueue, audit, ownerScope } from "./security";
import { checkSchedule, localParts, startOfDay, addDays } from "./time";
import { calculatePlatformFee, PRICING_POLICY_VERSION } from "../server/fees";
import { integer } from "../domain/validation";
function requireAppointment(mode: string) { if (mode === "QUOTE") throw new AppError(QUOTE_UNAVAILABLE, 503); }
export {capacity} from "./allocation-capacity";
function selectionPrice(s: Selection, config: import("./model").ModeConfig, timing: ReturnType<typeof checkSchedule> | null) {
    let subtotal: number | null = null, priceLabel = "Variable price - arrange the underlying price directly with the business";
    if (config.price.kind === "QUOTE_REQUIRED") throw new AppError(QUOTE_UNAVAILABLE, 503);
    if (config.price.kind === "ESTIMATED") return { subtotal: null, priceLabel: servicePriceLabel(config.price), servicePrice: { ...config.price } };
    if (config.price.kind !== "VARIABLE") {
        const factor = config.mode === "RENTAL" ? s.quantity * (timing?.durationUnits ?? 1) : config.price.kind === "PER_PERSON" ? s.partySize : config.price.kind === "PER_NIGHT" ? (timing?.durationUnits ?? 1) : 1;
        integer(factor, 1);
        subtotal = integer(config.price.cents * factor);
        priceLabel = config.price.kind === "STARTING" ? "Advertised minimum; final price is agreed directly with the business" : "Underlying price; pay the business directly";
    }
    return { subtotal, priceLabel, ...(config.mode === "SERVICE" && config.price.kind === "FIXED" ? { servicePrice: { kind: "FIXED" as const, cents: config.price.cents } } : {}) };
}
function assertAcceptedReview(accepted:unknown,facts:object){
 if(accepted===undefined)return;
 if(!accepted||typeof accepted!=="object"||Array.isArray(accepted))throw new AppError("Review the current price before checkout");
 const expected=accepted as Record<string,unknown>,actual=facts as Record<string,unknown>;
 if(JSON.stringify(expected.servicePrice===undefined?undefined:parseServicePrice(expected.servicePrice))!==JSON.stringify(actual.servicePrice===undefined?undefined:parseServicePrice(actual.servicePrice)))throw new AppError("Service pricing changed. Review your request again.",409);
 for(const key of ["underlyingSubtotalCents","platformFeeCents","quantity","partySize","durationUnits","durationUnit","customerPhone","priceLabel","pricingPolicyVersion"])if(expected[key]!==actual[key])throw new AppError("Price or request details changed. Review your request again.",409);
}
export interface QuoteBooking {photos:string[];id:string;version:number;serviceName:string;response:QuoteResponse;claim(tx:Transaction,requestId:string):Promise<void>}
export interface CheckoutResult {
    requestId: string;
    confirmationToken: string;
    snapshot: Snapshot;
    status: RequestRecord["status"];
}
export class BookingService {
    constructor(readonly repo: Repository, readonly geocoder: Geocoder, readonly payments: PaymentAdapter, private confirmationKey: string, private keyVersion = "v1", private previousKeys: Readonly<Record<string, string>> = {}, private durableCheckout = false, private abuse?:AbuseProtection) {
        if (confirmationKey.length < 32 || !/^[a-z0-9-]{1,40}$/.test(keyVersion) || Object.entries(previousKeys).some(([id, key]) => !(/^[a-z0-9-]{1,40}$/.test(id)) || typeof key !== "string" || key.length < 32))
            throw new Error("Invalid confirmation signing configuration");
    }
    get geography(){return this.geographyFor(this.geocoder);}
    geographyFor(geocoder:Geocoder){return new GeographicAdmission(this.repo,geocoder,this.confirmationKey);}
    private confirmationToken(id: string, version = this.keyVersion) {
        const key = version === this.keyVersion ? this.confirmationKey : this.previousKeys[version];
        if (!key)
            throw new AppError("Historical confirmation key is unavailable", 503);
        return createHmac("sha256", key).update("confirmation:" + id).digest("base64url");
    }
    async checkout(input: unknown, capability: string, key: string, now: Date, browser: string,acceptedReview?:unknown,bot?:{token:unknown;principal:string},quote?:QuoteBooking,retryOf?:string,retryToken?:string): Promise<CheckoutResult> {
        const s = selection(input);
        string(key, 100);
        const validateCapability = (tx: Transaction) => requestCapability(tx, capability, s.businessId, browser, now);
        const payloadHash = hash(JSON.stringify(quote?{selection:s,quoteId:quote.id,version:quote.version,response:quote.response}:s));
        const replay = async (tx: Transaction): Promise<CheckoutResult | null> => {
            if(retryOf&&retryToken){const parent=await receiptAccess(tx,retryToken,now,retryOf);if(parent&&parent.payment!=="REFUNDED"&&await paymentProgress(tx,parent,false,now)!=="UNPAID")throw new AppError("Check the previous payment status before choosing another appointment",409);}
            if(retryOf){const parent=await receiptAccess(tx,retryToken??"",now,retryOf).catch(error=>{if(error instanceof AppError&&error.status===404)throw new AppError("Retry unavailable",409);throw error;});if(!parent||parent.businessId!==s.businessId||parent.offeringId!==s.offeringId||!retryToken||parent.confirmedAt||Date.parse(parent.expiresAt)>now.getTime())throw new AppError("Retry unavailable",409);const child=(await tx.find("requests",{businessId:s.businessId,retryOf}))[0];if(child){if(child.payloadHash!==payloadHash)throw new AppError("Retry already used for different appointment details",409);const snapshot=(await tx.find("snapshots",{requestId:child.id,businessId:s.businessId}))[0]!;return {requestId:child.id,confirmationToken:this.confirmationToken(child.id,child.confirmationKeyVersion??"v1"),snapshot,status:child.status};}}
            const previous = (await tx.find("requests", { businessId: s.businessId, idempotencyKey: key }))[0];
            if (previous) {
                if (previous.browserHash !== hash(browser))
                    throw new AppError("Request belongs to another browser", 403);
                if (previous.payloadHash !== payloadHash)
                    throw new AppError("Idempotency key was used with a different request", 409);
                const snap = (await tx.find("snapshots", { businessId: s.businessId, requestId: previous.id }))[0]!;
                assertAcceptedReview(acceptedReview,snap);
                return { requestId: previous.id, confirmationToken: this.confirmationToken(previous.id, previous.confirmationKeyVersion ?? "v1"), snapshot: snap, status: previous.status };
            }
            return null;
        };
        const cached = await this.repo.transaction([], async (tx) => { await validateCapability(tx); const previous = await replay(tx); if (previous) return previous; const item = await tx.get("offerings", s.offeringId); if (item?.businessId === s.businessId && item.configurations.find(c => c.mode === s.mode)?.price.kind === "QUOTE_REQUIRED"&&!quote) throw new AppError(QUOTE_UNAVAILABLE, 503); return null; });
        if (cached)
            return cached;
        await this.repo.transaction([],tx=>assertReceiptIssuance(tx,this.keyVersion));
        requireAppointment(s.mode);
        if(this.abuse)await this.abuse.booking(browser,s.businessId,s.contact.phone,bot?.principal??"",bot?.token,now);
        await rateLimit(this.repo, "checkout-browser:" + s.businessId + ":" + hash(browser), 10, now);
        // No provider call occurs before abuse validation or on a historical replay.
        const eligibility = s.fulfillment === "MOBILE" ? await this.geography.address({browser,principal:bot?.principal??browser,businessId:s.businessId,offeringId:s.offeringId,address:s.contact.address,request:key+":"+capability},now) : null;
        return this.repo.transaction(["tenant:" + s.businessId,"receipt-key:"+this.keyVersion], async (tx) => {
            await validateCapability(tx);
            const existing = await replay(tx);
            if (existing)
                return existing;
            await assertReceiptIssuance(tx,this.keyVersion);
            if(this.abuse)await this.abuse.assertUnblocked(tx,s.businessId,hash(browser),now);
            const business = await tx.get("businesses", s.businessId), offering = await tx.get("offerings", s.offeringId);
            if (!business || business.status !== "PUBLISHED" || !business.published || !offering || offering.businessId !== s.businessId || !offering.active || !business.modes.includes(s.mode))
                throw new AppError("Offering is not available", 404);
            const sourceConfig = offering.configurations.find(c => c.mode === s.mode);
            const config=quote&&sourceConfig?.mode==="SERVICE"?{...sourceConfig,price:quote.response.price}:sourceConfig;
            if (!config || !config.fulfillments.includes(s.fulfillment))
                throw new AppError("Unsupported offering or fulfillment");
            if (config.price.kind === "QUOTE_REQUIRED") throw new AppError(QUOTE_UNAVAILABLE, 503);
            if(eligibility)await this.geography.assert(tx,eligibility,now);
            if (s.fulfillment !== "MOBILE" && s.contact.address)
                throw new AppError("An address is not needed for storefront fulfillment");
            if (s.mode !== "RENTAL" && s.quantity !== 1)
                throw new AppError("Quantity is only applicable to pooled rentals");
            if (s.mode !== "RESERVATION" && s.partySize !== 1)
                throw new AppError("Party size is only applicable to reservations");
            if (s.mode === "QUOTE" && (!s.contact.notes || s.photos.length < 1 || s.startLocal || s.endLocal))
                throw new AppError("Quotes require a description and 1-3 photos, without scheduling");
            for (const id of s.photos) {
                if ((await tx.find("requests", { businessId: s.businessId }, { limit: 1, containsPhoto: id })).length)
                    throw new AppError("Quote image already belongs to another request", 403);
                const media = await tx.get("media", id);
                if (!media || media.businessId !== business.id || media.kind !== "QUOTE" || media.capabilityHash !== hash(capability) || media.expiresAt && Date.parse(media.expiresAt) <= now.getTime())
                    throw new AppError("Invalid or expired quote image");
            }
            const id = randomUUID(), token = this.confirmationToken(id), expiresAt = new Date(now.getTime() + 15 * 60000).toISOString();
            if(quote){await quote.claim(tx,id);for(const photo of quote.photos){const image=await tx.get("media",photo);if(!image||image.businessId!==s.businessId||image.quoteId!==quote.id||image.kind!=="QUOTE")throw new AppError("Quote photo unavailable",409);}}
            let timing: ReturnType<typeof checkSchedule> | null = null;
            if (config.mode !== "QUOTE") {
                const shared=config.mode==="SERVICE"?await serviceSchedulingResource(tx,business):null,resourceId=shared?.resource.id??offering.resourceId,resource=shared?.resource??(resourceId?await tx.get("resources",resourceId):null);
                if (!resource || resource.businessId !== business.id)
                    throw new AppError("Capacity settings are unavailable");
                timing = checkSchedule(s, config, resource.hours, business.timeZone, now,business.storefrontHours);
                const allocation: Allocation = { id: randomUUID(), businessId: business.id, requestId: id, resourceId: resource.id, start: timing.occupiedStart, end: timing.occupiedEnd,
                    units: config.mode === "RENTAL" ? s.quantity : config.mode === "RESERVATION" && config.capacityUnit === "PERSON" ? s.partySize : 1, status: "HELD", expiresAt };
                capacity(await schedulingCapacity(tx, shared?.business??business, resource.id, { ranges: [{ field: "end", operator: "gt", value: allocation.start }, { field: "start", operator: "lt", value: allocation.end }] }), allocation, resource.capacity, now);
                // Request is inserted before its allocation below to satisfy database foreign keys.
                const request = this.request(s, id, expiresAt, hash(token), business, timing, offering.name, now, config.mode === "RESERVATION" ? config.arrivalInstructions : "");
                await tx.put("requests", { ...request,...(retryOf?{retryOf}:{}),...(quote?{quoteId:quote.id,offeringName:quote.serviceName,photos:quote.photos}:{}), browserHash: hash(browser), idempotencyKey: key, payloadHash });
                await tx.put("allocations", allocation);
            }
            else
                await tx.put("requests", { ...this.request(s, id, expiresAt, hash(token), business, null, offering.name, now, ""), browserHash: hash(browser), idempotencyKey: key, payloadHash });
            if(eligibility)await audit(tx,business.id,"GEOGRAPHY_ADMITTED_V2:"+eligibility.revision+":"+offering.id,"CUSTOMER_CAPABILITY",now,id);
            const { subtotal, priceLabel, servicePrice } = selectionPrice(s, config, timing);
            const quoteFacts:AcceptedQuote|undefined=quote&&config.mode==="SERVICE"&&timing?{quoteId:quote.id,version:quote.version,serviceId:offering.id,serviceName:quote.serviceName,response:quote.response,fulfillment:s.fulfillment as "MOBILE"|"STOREFRONT",durationMinutes:config.durationMinutes,bufferBefore:config.bufferBefore,bufferAfter:config.bufferAfter,noticeMinutes:config.noticeMinutes,radiusMiles:config.radiusMiles,start:timing.start,end:timing.end}:undefined;
            const snapshot: Snapshot = Object.freeze({...(quoteFacts?{acceptedQuote:quoteFacts}:{}), id: randomUUID(), businessId: business.id as BusinessId, offeringId: offering.id as OfferingId, requestId: id, mode: s.mode, fulfillment: s.fulfillment, quantity: s.quantity, partySize: s.partySize, durationUnits: timing?.durationUnits ?? null,
                durationUnit: config.price.kind === "DAILY" || config.price.kind === "PER_NIGHT" ? "DAY" : config.price.kind === "HOURLY" ? "HOUR" : null,
                priceKind: subtotal === null ? "UNKNOWN" : "KNOWN", priceBasis: subtotal === null ? null : config.mode === "RENTAL" || config.price.kind === "PER_NIGHT" ? "QUANTITY_DURATION" : config.price.kind === "PER_PERSON" ? "QUANTITY" : "FIXED", unitAmountCents: "cents" in config.price ? config.price.cents : null,
                underlyingSubtotalCents: subtotal, platformFeeCents: calculatePlatformFee(s.mode, subtotal), pricingPolicyVersion: PRICING_POLICY_VERSION, currency: "USD", recipient: "JOBFRAY", processingCostPayer: "JOBFRAY", createdAt: now.toISOString(), priceLabel, customerPhone: s.contact.phone, ...(servicePrice ? { servicePrice } : {}), policyDisclosureVersion: s.mode==="SERVICE"?CURRENT_APPOINTMENT_DISCLOSURE_VERSION:"jf-booking-v3-2026-11-27" });
            assertAcceptedReview(acceptedReview,snapshot);
            await tx.put("snapshots", snapshot);
            await audit(tx, business.id, "CHECKOUT_HELD", "BROWSER_CAPABILITY", now, id);
            return { requestId: id, confirmationToken: token, snapshot, status: "PENDING_PAYMENT" };
        });
    }
    async acceptPolicy(requestId:string,token:string,input:unknown,now:Date){
        return this.repo.transaction(["request:"+requestId],async tx=>{
            const request=await receiptAccess(tx,token,now,requestId);
            if(!request||request.status!=="PENDING_PAYMENT"||Date.parse(request.expiresAt)<=now.getTime())throw new AppError("Checkout hold expired or already processed",409);
            return recordPolicyAcceptance(tx,request,input,now);
        });
    }
    async preview(input: unknown, now: Date) {
        const s = selection(input);
        requireAppointment(s.mode);
        return this.repo.transaction([], async (tx) => {
            const business = await tx.get("businesses", s.businessId), offering = await tx.get("offerings", s.offeringId), config = offering?.configurations.find(c => c.mode === s.mode);
            if (!business?.published || business.status !== "PUBLISHED" || !offering?.active || offering.businessId !== business.id || !business.modes.includes(s.mode) || !config || !config.fulfillments.includes(s.fulfillment))
                throw new AppError("Offering unavailable", 404);
            if (config.price.kind === "QUOTE_REQUIRED") throw new AppError(QUOTE_UNAVAILABLE, 503);
            let timing: ReturnType<typeof checkSchedule> | null = null;
            if (config.mode !== "QUOTE") {
                const shared=config.mode==="SERVICE"?await serviceSchedulingResource(tx,business):null,resourceId=shared?.resource.id??offering.resourceId,resource=shared?.resource??(resourceId?await tx.get("resources",resourceId):null);
                if (!resource || resource.businessId !== business.id)
                    throw new AppError("Capacity unavailable");
                timing = checkSchedule(s, config, resource.hours, business.timeZone, now,business.storefrontHours);
            }
            const { subtotal, priceLabel, servicePrice } = selectionPrice(s, config, timing);
            return {...(servicePrice ? {servicePrice} : {}), pricingPolicyVersion:PRICING_POLICY_VERSION, underlyingSubtotalCents: subtotal, platformFeeCents: calculatePlatformFee(s.mode, subtotal), priceLabel, quantity: s.quantity, partySize: s.partySize, durationUnits: timing?.durationUnits ?? null, durationUnit: config.price.kind === "DAILY" || config.price.kind === "PER_NIGHT" ? "DAY" : config.price.kind === "HOURLY" ? "HOUR" : null, customerPhone: s.contact.phone };
        });
    }
    private request(s: Selection, id: string, expiresAt: string, confirmationHash: string, b: {
        id: string;
        name: string;
        phone: string;
        email: string;
        address: string;
        timeZone: string;
    }, timing: ReturnType<typeof checkSchedule> | null, offeringName: string, now: Date, instructions: string): RequestRecord {
        return { id, businessId: b.id, offeringId: s.offeringId, mode: s.mode, fulfillment: s.fulfillment, idempotencyKey: "", payloadHash: "", paymentIntentId: null, status: "PENDING_PAYMENT", payment: "CREATED", start: timing?.start ?? null, end: timing?.end ?? null, expiresAt, contact: s.contact, photos: s.photos, confirmationHash, confirmationKeyVersion: this.keyVersion, reference: "JF-" + randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase(), offeringName, businessName: b.name, businessPhone: b.phone, businessEmail: b.email, businessAddress: s.fulfillment === "STOREFRONT" ? b.address : "", timeZone: b.timeZone, instructions, createdAt: now.toISOString(), confirmedAt: null, priceLabel: "", refundReason: null };
    }
    async slots(businessId: string, offeringId: string, mode: string, fulfillment: string, date: string, now: Date, partySize?: number) {
        return this.repo.transaction([], async (tx) => {
            const b = await tx.get("businesses", businessId), o = await tx.get("offerings", offeringId), c = o?.configurations.find(c => c.mode === mode);
            if (!b?.published || b.status !== "PUBLISHED" || !o?.active || o.businessId !== businessId || !c || !b.modes.includes(c.mode) || !c.fulfillments.includes(fulfillment as "MOBILE" | "STOREFRONT") || c.mode === "QUOTE")
                throw new AppError("Offering not available", 404);
            if (c.mode === "RENTAL" || c.mode === "RESERVATION" && c.interval === "MULTIDAY")
                return { slots: [], range: true };
            const shared=c.mode==="SERVICE"?await serviceSchedulingResource(tx,b):null,resourceId=shared?.resource.id??o.resourceId,r=shared?.resource??(resourceId?await tx.get("resources",resourceId):null);
            if (!r || r.businessId !== businessId)
                throw new AppError("Capacity not available", 404);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
                throw new AppError("Choose a date");
            const firstDate = localParts(now.getTime(), b.timeZone).date;
            let validDate = false;
            try {
                validDate = addDays(date, 0) === date;
            }
            catch { }
            if (!validDate || date < firstDate || date > addDays(firstDate, (c.mode==="SERVICE"?SERVICE_BOOKING_DAYS:30)-1))
                throw new AppError(c.mode==="SERVICE"?`Choose a date within the ${SERVICE_BOOKING_DAYS}-day booking window`:"Choose a date within the appointment booking window");
            const dayStart = startOfDay(date, b.timeZone), dayEnd = startOfDay(addDays(date, 1), b.timeZone);
            const before = c.mode === "SERVICE" ? c.bufferBefore : 0, after = c.mode === "SERVICE" ? c.durationMinutes + c.bufferAfter : c.slotMinutes;
            const allocations = await schedulingCapacity(tx, shared?.business??b, r.id, { oneOf: { field: "status", values: ["HELD", "CONFIRMED"] }, ranges: [{ field: "end", operator: "gt", value: new Date(dayStart - before * 60000).toISOString() }, { field: "start", operator: "lt", value: new Date(dayEnd + after * 60000).toISOString() }] });
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
                throw new AppError("Choose a date");
            return { slots: eligibleSlots(b,offeringId,c,r,fulfillment,date,now,allocations,partySize), range:false };
        });
    }
    async intent(requestId: string, token: string, now: Date = new Date(), policyAcceptance?:unknown) {
        if(this.durableCheckout&&await this.repo.transaction([],async tx=>(await receiptAccess(tx,token,now,requestId))?.mode==="SERVICE"))return new CheckoutRecovery(this.repo,this.payments,(event,at)=>this.acceptVerifiedPayment(event,at)).start(requestId,token,now,policyAcceptance);
        const result = await this.repo.transaction(["request:" + requestId], async (tx) => {
            const request = await receiptAccess(tx,token,now,requestId);
            if (!request)
                throw new AppError("Not found", 404);
            requireAppointment(request.mode);
            if (request.status !== "PENDING_PAYMENT" || Date.parse(request.expiresAt) <= now.getTime())
                throw new AppError("Checkout hold expired or already processed", 409);
            const acceptance=policyAcceptance===undefined?await recordedPolicyAcceptance(tx,request,now):await recordPolicyAcceptance(tx,request,policyAcceptance,now);
            const snapshot = (await tx.find("snapshots", { businessId: request.businessId, requestId }))[0]!;
            if (this.durableCheckout || request.quoteId) {
                const id = "checkout-create:" + request.id;
                if (!await tx.get("operations", id))
                    await tx.put("operations", { id, businessId: request.businessId, kind: "CHECKOUT_CREATE", state: "RUNNING", availableAt: now.toISOString(), attempts: 1, leaseUntil: null, payload: { requestId: request.id, amountCents: snapshot.platformFeeCents, startedAt: now.toISOString(), policyAcceptanceId:acceptance.id } });
            }
            return { request, snapshot, acceptance };
        });
        const intent = await this.payments.create({ requestId, amountCents: result.snapshot.platformFeeCents, currency: "USD", idempotencyKey: "jf-fee:" + requestId,
            policyDisclosureVersion:result.snapshot.policyDisclosureVersion,pricingPolicyVersion: result.snapshot.pricingPolicyVersion, mode: result.snapshot.mode, underlyingSubtotalCents: result.snapshot.underlyingSubtotalCents,
            providerExpiresAt: Math.floor(Date.parse(result.request.createdAt) / 1000) + 3600 });
        await this.repo.transaction(["tenant:" + result.request.businessId], async (tx) => {
            const current = (await tx.get("requests", requestId))!;
            if (current.paymentIntentId && current.paymentIntentId !== intent.id)
                throw new AppError("Provider idempotency conflict", 409);
            await tx.put("requests", { ...current, paymentIntentId: intent.id });
            await bindPolicyPayment(tx,current,result.acceptance,intent.id,now);
            if (this.durableCheckout || current.quoteId) {
                const prepared = await tx.get("operations", "checkout-create:" + current.id);
                if (prepared)
                    await tx.put("operations", { ...prepared, state: "DONE", payload: { ...prepared.payload, sessionId: intent.id } });
            }
            if (this.durableCheckout) {
                const id = "checkout:" + intent.id;
                if (!await tx.get("operations", id))
                    await tx.put("operations", { id, businessId: current.businessId, kind: "CHECKOUT_RECONCILE", state: "PENDING", availableAt: now.toISOString(), attempts: 0, leaseUntil: null, payload: { sessionId: intent.id, expiresAt: current.expiresAt } });
            }
        });
        return intent;
    }
    /** Only callers that already validated a request-scoped access capability may use this internal receipt bridge. */
    async resumeQuote(requestId:string,quoteId:string|null,now:Date){return this.repo.transaction([],async tx=>{const r=await tx.get("requests",requestId);if(!r||(r.quoteId??null)!==quoteId||!r.confirmedAt&&(r.status!=="PENDING_PAYMENT"||Date.parse(r.expiresAt)<=now.getTime()))return null;const snapshot=(await tx.find("snapshots",{businessId:r.businessId,requestId:r.id}))[0]!;return {requestId:r.id,confirmationToken:this.confirmationToken(r.id,r.confirmationKeyVersion??"v1"),snapshot,status:r.status};});}
    async prepareQuoteRetry(requestId:string|null,quoteId:string|null,now:Date){
        if(!requestId)return;
        const old=await this.repo.transaction([],tx=>tx.get("requests",requestId));if(!old||(old.quoteId??null)!==quoteId)throw new AppError("Booking retry unavailable",409);if(old.confirmedAt)throw new AppError("This quote already has a confirmed booking",409);if(Date.parse(old.expiresAt)>now.getTime()&&old.status==="PENDING_PAYMENT")return;
        if(old.payment!=="CREATED"&&old.payment!=="REFUNDED")throw new AppError("Previous payment requires reconciliation before retry",409);
        let recovery=await this.repo.transaction([],tx=>tx.get("operations","checkout-create:"+requestId));
        if(recovery?.payload.version===2&&old.payment!=="REFUNDED"&&recovery.payload.phase!=="UNPAID"){
            await new CheckoutRecovery(this.repo,this.payments,(event,at)=>this.acceptVerifiedPayment(event,at)).recoverRequest(requestId,now);
            recovery=await this.repo.transaction([],tx=>tx.get("operations","checkout-create:"+requestId));
            if(recovery?.payload.phase!=="UNPAID")throw new AppError("Previous payment is being reconciled. Check payment status before trying again.",409);
        }
        if(old.paymentIntentId&&old.payment!=="REFUNDED"&&recovery?.payload.phase!=="UNPAID"){
            if(!this.payments.status||!this.payments.expire)throw new AppError("Previous checkout requires reconciliation",503);
            let status=await this.payments.status(old.paymentIntentId);if(status.paid)throw new AppError("Previous payment is being reconciled",409);if(status.status==="open"){await this.payments.expire(old.paymentIntentId);status=await this.payments.status(old.paymentIntentId);}if(status.paid||status.status!=="expired")throw new AppError("Previous checkout is not safely closed",409);
        }
        await this.repo.transaction(["tenant:"+old.businessId],async tx=>{const current=await tx.get("requests",requestId),op=await tx.get("operations","checkout-create:"+requestId);if(!current||(current.quoteId??null)!==quoteId||current.confirmedAt||current.paymentIntentId!==old.paymentIntentId)throw new AppError("Booking changed during retry",409);if(!current.paymentIntentId&&op&&op.payload.phase!=="UNPAID")throw new AppError("An earlier checkout creation is still uncertain",409);if(op)await tx.put("operations",{...op,payload:{...op.payload,quoteRetrySafe:true}});if(current.paymentIntentId&&current.payment==="CREATED"&&recovery?.payload.version!==2){await tx.put("requests",{...current,status:"EXPIRED"});for(const a of await tx.find("allocations",{businessId:current.businessId,requestId:current.id}))if(a.status==="HELD")await tx.put("allocations",{...a,status:"RELEASED",expiresAt:null});const id="checkout:"+current.paymentIntentId,closed=await tx.get("operations",id);await tx.put("operations",{id,businessId:current.businessId,kind:"CHECKOUT_RECONCILE",state:"DONE",availableAt:now.toISOString(),attempts:closed?.attempts??0,leaseUntil:null,payload:{...closed?.payload,sessionId:current.paymentIntentId,expiresAt:current.expiresAt}});}});
    }
    async paymentEvent(payload: string, signature: string, now: Date) {
        const event = await this.payments.verify(payload, signature);
        return this.acceptVerifiedPayment(event, now);
    }
    /** Trusted adapter output only; browser input must never enter this boundary. */
    async acceptVerifiedPayment(event: import("./providers").VerifiedPayment, now: Date) {
        const businessId = await this.repo.transaction([], async (tx) => (await tx.get("requests", event.requestId))?.businessId);
        if (!businessId)
            throw new AppError("Unknown payment request", 404);
        return this.repo.transaction(["tenant:" + businessId, "payment:" + event.paymentId], async (tx) => {
            const request = (await tx.get("requests", event.requestId))!, snapshot = (await tx.find("snapshots", { businessId, requestId: request.id }))[0]!;
            if (request.paymentIntentId !== event.intentId)
                throw new AppError("Payment identity does not match checkout", 403);
            const prepared=await tx.get("operations","checkout-create:"+request.id);
            if(typeof prepared?.payload.policyAcceptanceId==="string"){
                const acceptance=await tx.get("audits",prepared.payload.policyAcceptanceId);
                if(!acceptance)throw new AppError("Payment policy acceptance evidence is missing",503);
                await bindPolicyPayment(tx,request,acceptance,event.intentId,now);
            }
            const duplicate = await tx.get("events", event.eventId);
            if (duplicate) {
                if (duplicate.providerId !== event.paymentId || duplicate.requestId !== request.id || duplicate.amountCents !== event.amountCents)
                    throw new AppError("Payment event identity conflict", 409);
                return { status: request.status };
            }
            const paid = (await tx.find("events", { providerId: event.paymentId }))[0];
            if (paid && (paid.requestId !== request.id || paid.amountCents !== event.amountCents))
                throw new AppError("Payment is already bound to another request", 409);
            // Every verified event is durable. A second payment identity is a duplicate-charge remediation.
            const prior = (await tx.find("events", { businessId, requestId: request.id }))[0];
            await tx.put("events", { id: event.eventId, businessId, requestId: request.id, providerId: event.paymentId, amountCents: event.amountCents, currency: event.currency, processedAt: now.toISOString() });
            if (paid)
                return { status: request.status };
            const allocations = await tx.find("allocations", { businessId, requestId: request.id });
            const missingAllocation = request.mode !== "QUOTE" && allocations.length !== 1;
            const occurred=event.occurredAt===undefined?now.getTime():Date.parse(event.occurredAt);
            // Stripe charge timestamps have whole-second precision; request timestamps retain milliseconds.
            if(!Number.isFinite(occurred)||occurred>now.getTime()+5000||occurred<Math.floor(Date.parse(request.createdAt)/1000)*1000)throw new AppError("Invalid payment occurrence",403);
            let expired = occurred >= Date.parse(request.expiresAt) || allocations.some(a => a.status !== "HELD");
            const business = await tx.get("businesses", businessId);
            // After the bounded protection period, recheck shared capacity under the tenant lock.
            // Never revive a released allocation or displace another customer's reservation.
            if(!expired&&!missingAllocation&&allocations.some(a=>Date.parse(a.expiresAt??"")<=now.getTime())){
                if(!business)expired=true;
                else try{
                    const shared=await serviceSchedulingResource(tx,business),a=allocations[0]!;
                    const candidate={...a,resourceId:shared.resource.id,expiresAt:new Date(now.getTime()+60000).toISOString()};
                    const existing=(await schedulingCapacity(tx,shared.business,shared.resource.id,{ranges:[{field:"end",operator:"gt",value:a.start},{field:"start",operator:"lt",value:a.end}]})).filter(row=>row.requestId!==request.id);
                    capacity(existing,candidate,shared.resource.capacity,now);
                }catch{expired=true;}
            }
            const quoteRecord=request.quoteId?await getFreeQuote(tx,request.quoteId):null;
            const quoteConflict=quoteRecord&&(quoteRecord.state!=="RESPONDED"||quoteRecord.pendingBookingId!==request.id||snapshot.acceptedQuote?.version!==quoteRecord.version);
            const failure = missingAllocation ? "JF_ALLOCATION_MISSING" : event.amountCents !== snapshot.platformFeeCents ? "PAYMENT_AMOUNT_MISMATCH" : prior ? "DUPLICATE_CHARGE" : quoteConflict ? "HOLD_EXPIRED" : request.status !== "PENDING_PAYMENT" || expired ? "HOLD_EXPIRED" : business?.status !== "PUBLISHED" ? "BUSINESS_UNAVAILABLE" : null;
            if (failure) {
                // Preserve a previously fulfilled confirmation if a later duplicate charge arrives.
                if (!request.confirmedAt) {
                    request.status = "REFUND_REQUIRED";
                    for (const a of allocations)
                        await tx.put("allocations", { ...a, status: "RELEASED", expiresAt: null });
                }
                request.payment = "REFUND_REQUIRED";
                request.refundReason = failure;
                const refund = { id: randomUUID(), businessId, requestId: request.id, paymentId: event.paymentId, reason: failure, state: "REQUIRED" as const, createdAt: now.toISOString(), resolvedAt: null };
                await tx.put("refunds", refund);
                await audit(tx, businessId, refundAuthorizationAction({ id: refund.id, reason: failure }), "PAYMENT", now, request.id);
            }
            else {
                for (const a of allocations)
                    await tx.put("allocations", { ...a, status: "CONFIRMED", expiresAt: null });
                request.status = request.mode === "QUOTE" ? "DELIVERED" : "CONFIRMED";
                request.payment = "SUCCEEDED";
                request.settledPaymentId = event.paymentId;
                request.confirmedAt = now.toISOString();
                request.priceLabel = snapshot.priceLabel;
                for (const id of request.photos) {
                    const media = await tx.get("media", id);
                    if (media)
                        await tx.put("media", { ...media, expiresAt: new Date(Math.max(now.getTime() + 180 * 86400000, Date.parse(legacyReceiptExpiry(request)))).toISOString() });
                }
                await enqueue(tx, { businessId, destination: (await tx.get("accounts", business!.ownerId))!.email, channel: "EMAIL", kind: "CONFIRMED_REQUEST", body: `${request.reference}: ${request.offeringName}. Open your authenticated JobFray dashboard for details.`, key: "confirmed-email:" + request.id }, now);
                if (business?.pushEnabled)
                    await enqueue(tx, { businessId, destination: business.ownerId, channel: "PUSH", kind: "CONFIRMED_REQUEST", body: "A new request is available in your dashboard.", key: "confirmed-push:" + request.id }, now);
                if(request.quoteId)await confirmQuote(tx,request.quoteId,request.id,now);
                {if(request.contact.email){const version=request.confirmationKeyVersion??"v1",hasKey=version===this.keyVersion||Boolean(this.previousKeys[version]),raw=await receiptDelivery(tx,request,hasKey?this.confirmationToken(request.id,version):null,now);if(raw)await enqueue(tx,{businessId,destination:request.contact.email,channel:"EMAIL",kind:"QUOTE_BOOKING_CONFIRMED",body:raw,key:"quote-customer-confirmed:"+request.id},now);}}
                await audit(tx, businessId, "REQUEST_CONFIRMED", "PAYMENT", now, request.id);
            }
            await tx.put("requests", request);
            return { status: request.status };
        });
    }
    async openConfirmation(token: string, principal: string, now: Date) {
        await rateLimit(this.repo, "confirmation-open:" + principal, 60, now);
        return this.confirmation(token,now);
    }
    async confirmation(token: string, now:Date = new Date()) {
        return this.repo.transaction([], async (tx) => {
            const request = await receiptAccess(tx,token,now);
            if (!request)
                throw new AppError("Confirmation not found", 404);
            const snapshot = customerSnapshot((await tx.find("snapshots", { businessId: request.businessId, requestId: request.id }))[0]!);
            const policyHref=await receiptPolicyHref(tx,request,now);
            const refunds = await tx.find("refunds", { businessId: request.businessId, requestId: request.id });
            let refundState = refunds.some(r => r.state === "FAILED") ? "FAILED" as const
                : refunds.some(r => r.state === "REQUIRED" || r.state === "PROCESSING") ? "PENDING" as const
                : refunds.some(r => r.state === "REFUNDED") ? "REFUNDED" as const : null;
            const financialRow=request.settledPaymentId?await tx.get("operations","financial:"+hash(request.settledPaymentId)):null;
            const totals=financialRow?financialTotals(financialFacts(financialRow.payload.facts)):null;
            if(totals&&totals.refundedCents===snapshot.platformFeeCents&&!refunds.some(r=>r.state!=="REFUNDED"))refundState="REFUNDED";
            const financialSummary=totals?{refundedCents:totals.refundedCents,pendingRefundCents:totals.pendingRefundCents,refundStatus:totals.refundStatus,underReview:totals.refundRestricted}:null;
            const business=await tx.get("businesses",request.businessId),bookingHref=business?.status!=="PUBLISHED"?"/find":request.quoteId?"/quote#appointment":"/request/"+business.slug+"/"+request.offeringId+"?mode=SERVICE";
            let paymentResolution=await paymentProgress(tx,request,Boolean(refundState),now);
            if(business?.status!=="PUBLISHED"){if(paymentResolution==="PAYABLE")paymentResolution="VERIFYING";if(paymentResolution==="NOT_STARTED")paymentResolution="UNPAID";}
            const held=["NOT_STARTED","PAYABLE"].includes(paymentResolution)?await tx.find("allocations",{businessId:request.businessId,requestId:request.id}):[];
            const canContinuePayment=business?.status==="PUBLISHED"&&held.length===1&&held[0]!.status==="HELD"&&Date.parse(held[0]!.expiresAt??"")>now.getTime()&&Boolean(await recordedPolicyAcceptance(tx,request,now).catch(()=>null));
            const canChooseAppointment=paymentResolution==="UNPAID"||!request.confirmedAt&&request.payment==="REFUNDED"&&refundState==="REFUNDED"&&refunds.every(r=>r.state==="REFUNDED");
            if (!request.confirmedAt)
                return { policyHref,requestId:request.id,canContinuePayment,canChooseAppointment,retryContact:paymentResolution==="NOT_STARTED"||canChooseAppointment?request.contact:null,bookingHref,accessToken: token, status: request.status, reference: request.reference, snapshot, refundState,financialSummary,paymentResolution };
            const appointment=await appointmentView(tx,request,now);
            return { policyHref,accessToken: token, status: request.status, reference: request.reference, snapshot, refundState,financialSummary,paymentResolution, appointment, request:{...request,businessName:business?.name??request.businessName,businessPhone:business?.phone??request.businessPhone,businessEmail:business?.email??request.businessEmail,originalStart:request.start,originalEnd:request.end,start:appointment?.start??request.start,end:appointment?.end??request.end} };
        });
    }
    /** QuoteService validates the protected quote capability before requesting this exact binding. */
    async receiptForQuote(requestId:string,quoteId:string){
        return this.repo.transaction([],async tx=>{
            const request=await tx.get("requests",requestId);
            if(!request||request.quoteId!==quoteId)throw new AppError("Booking unavailable",404);
            const snapshot=(await tx.find("snapshots",{businessId:request.businessId,requestId}))[0];
            if(!snapshot)throw new AppError("Booking unavailable",404);
            return {requestId:request.id,status:request.status,snapshot,confirmationToken:this.confirmationToken(request.id,request.confirmationKeyVersion??"v1")};
        });
    }
    async reconcile(now: Date, limit = 100) {
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new AppError("Invalid expired-hold batch limit");
        await reconcileClosureRefunds(this.repo,now,limit);
        const tenants = await this.repo.transaction([], async (tx) => [...new Set((await tx.find("requests", { status: "PENDING_PAYMENT" }, { limit, ranges: [{ field: "expiresAt", operator: "lte", value: now.toISOString() }] })).map(r => r.businessId))]);
        let count = 0;
        for (const businessId of tenants) {
            if (count >= limit) break;
            const processed = await this.repo.transaction(["tenant:" + businessId], async (tx) => {
                let changed = 0;
                for (const r of await tx.find("requests", { businessId, status: "PENDING_PAYMENT" }, { limit: limit - count, ranges: [{ field: "expiresAt", operator: "lte", value: now.toISOString() }] }))
                    if (Date.parse(r.expiresAt) <= now.getTime()) {
                        const checkout=await tx.get("operations","checkout-create:"+r.id);
                        // A provider session (including an uncertain creation) must be resolved first.
                        const closed=r.paymentIntentId?await tx.get("operations","checkout:"+r.paymentIntentId):null;
                        if((checkout||r.paymentIntentId)&&checkout?.payload.phase!=="UNPAID"&&closed?.state!=="DONE")continue;
                        await tx.put("requests", { ...r, status: "EXPIRED" });
                        for (const a of await tx.find("allocations", { businessId, requestId: r.id }))
                            await tx.put("allocations", { ...a, status: "RELEASED", expiresAt: null });
                        await audit(tx, businessId, "HOLD_EXPIRED", "RECONCILIATION", now, r.id);
                        changed++;
                    }
                return changed;
            });
            count += processed;
        }
        return count;
    }
    async recoverCheckouts(now:Date,limit=5,deadline=Infinity){return new CheckoutRecovery(this.repo,this.payments,(event,at)=>this.acceptVerifiedPayment(event,at)).run(now,limit,deadline);}
    async release(token: string | undefined, businessId: string, requestId: string, now: Date) {
        return this.repo.transaction(["tenant:" + businessId], async (tx) => {
            const scope = await ownerScope(tx, token, businessId, now), request = await tx.get("requests", requestId);
            if (!request || request.businessId !== businessId)
                throw new AppError("Not found", 404);
            if (request.start && Date.parse(request.start) <= now.getTime())
                throw new AppError("Only future capacity may be released");
            if (!request.confirmedAt)
                throw new AppError("Only confirmed records may be operationally released");
            for (const a of await tx.find("allocations", { businessId, requestId }))
                await tx.put("allocations", { ...a, status: "RELEASED", expiresAt: null });
            request.status = "RELEASED";
            await tx.put("requests", request);
            await audit(tx, businessId, "FUTURE_CAPACITY_RELEASED", scope.accountId, now, requestId);
            return { released: true };
        });
    }
}
export async function deliverNotifications(repo: Repository, transport: import("./providers").NotificationTransport, now: Date, limit = 50,options:{deadline?:number;concurrency?:number;clock?:()=>number;onQuarantined?:()=>void}={}) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new AppError("Invalid notification batch limit");
    const clock=options.clock??(()=>performance.now()),concurrency=options.concurrency??1,deadline=options.deadline??Infinity;
    if(!Number.isInteger(concurrency)||concurrency<1||concurrency>4||Number.isNaN(deadline))throw new AppError("Invalid notification processing budget");
    const began = clock();if(began>=deadline)return 0;
    const batch = await repo.transaction(["outbox-worker"], async (tx) => {
        const rows = [...await tx.find("outbox", { state: "PENDING" }, { limit,orderBy:"availableAt", oneOf: { field: "channel", values: ["EMAIL", "PUSH"] }, ranges: [{ field: "availableAt", operator: "lte", value: now.toISOString() }] }), ...await tx.find("outbox", { state: "SENDING" }, { limit,orderBy:"availableAt", oneOf: { field: "channel", values: ["EMAIL", "PUSH"] }, ranges: [{ field: "availableAt", operator: "lte", value: now.toISOString() }, { field: "leaseUntil", operator: "lte", value: now.toISOString() }] })].filter(r => r.state !== "SENT" && Date.parse(r.availableAt) <= now.getTime() && (!r.leaseUntil || Date.parse(r.leaseUntil) <= now.getTime())).sort((a,b)=>a.availableAt.localeCompare(b.availableAt)||a.id.localeCompare(b.id)).slice(0, limit);
        const leased = rows.map(row => ({ ...row, state: "SENDING" as const, leaseUntil: new Date(now.getTime() + 60000).toISOString(), leaseToken: randomUUID() }));
        for (const row of leased)
            await tx.put("outbox", row);
        return leased;
    });
    let next=0,attempted=0;
    await Promise.all(Array.from({length:Math.min(concurrency,batch.length)},async()=>{while(next<batch.length){const row=batch[next++]!;
        if(clock()>=deadline){await repo.transaction(["outbox:"+row.id],async tx=>{const current=await tx.get("outbox",row.id);if(current?.state==="SENDING"&&current.leaseToken===row.leaseToken)await tx.put("outbox",{...current,state:"PENDING",leaseUntil:null});});continue;}
        const owned = await repo.transaction(["outbox:" + row.id], async (tx) => { const current = await tx.get("outbox", row.id); if (!current || current.state !== "SENDING" || current.leaseToken !== row.leaseToken)
            return false;
            if(!await emailDeliveryAllowed(tx,current,new Date(now.getTime()+clock()-began))){const blocked={...current,state:"FAILED" as const,failedAt:now.toISOString(),failureCode:"RECIPIENT_IDENTITY_REVIEW",retryable:false,leaseUntil:null};delete blocked.leaseToken;await tx.put("outbox",blocked);return "quarantined" as const;}
            await tx.put("outbox", { ...current, leaseUntil: new Date(now.getTime() + clock() - began + 60000).toISOString() }); return true; });
        if(owned==="quarantined"){options.onQuarantined?.();continue;}
        if (!owned)
            continue;
        let sent = false,permanent=false,code="TRANSIENT_DELIVERY",yielded=false;attempted++;
        try {
            await transport.send(row,{shouldYield:()=>clock()>=deadline});
            sent = true;
        }
        catch(error) { if(error instanceof ProviderFailure){permanent=!error.retryable;code=error.code;yielded=code==="WORKER_YIELD";} /* no private data in logs */ }
        await repo.transaction(["outbox:" + row.id], async (tx) => {
            const current = await tx.get("outbox", row.id);
            if (!current || current.state !== "SENDING" || current.leaseToken !== row.leaseToken)
                return;
            const terminal=!sent&&!yielded&&(permanent||current.attempts+1>=8);
            await tx.put("outbox", { ...current, state: sent ? "SENT" : terminal?"FAILED":"PENDING", ...(terminal?{failureCode:code,failedAt:now.toISOString(),retryable:!permanent}:{}), attempts: current.attempts + (yielded?0:1), leaseUntil: null, availableAt: new Date(now.getTime()+clock()-began+(yielded?1000:Math.min(3600000, 30000 * 2 ** Math.min(current.attempts, 7)))).toISOString() });
        });
    }}));
    return attempted;
}
