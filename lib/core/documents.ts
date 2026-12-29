import {quoteWorkflow} from "./quote-workflow";
import { publicGeography } from "./public-geography";
import {financialFacts} from "../domain/financial-facts";
import { verifiedReview,reviewReport } from "../domain/reviews";
import { appointmentDocument } from "../domain/appointments";
import { freeQuote,acceptedQuote } from "../domain/quotes";
import { declarations } from "../domain/declarations";
import { servicePrice } from "../domain/service-catalog";
import { recordedFee } from "../domain/fee-policy";
import { onboardingRecord } from "../domain/onboarding";
import type { Table, Tables } from "./model";
import {validatePolicyEvidence} from "./policy-consent";
import type {Audit} from "./model";
import { record, integer, keys } from "../domain/validation";
import { legacyScheduling, AppError, string, email, phone, profile, content, hours, offering, whole, number } from "./validation";
/** Validate stored JSON aggregates at the adapter boundary; malformed records fail closed. */
export function storedDocument<K extends Table>(table: K, input: unknown): Tables[K] {
    const v = record(input);
    string(v.id, 100);
    if ("businessId" in v && v.businessId !== null)
        string(v.businessId, 100);
    if(table==="audits"&&v.policyAcceptance!==undefined)validatePolicyEvidence(v as unknown as Audit,{id:string(v.requestId,100),businessId:string(v.businessId,100)},new Date(string(v.at,40)));
    if(table==="audits"&&v.policyPayment!==undefined){const p=record(v.policyPayment);keys(p,["acceptanceId","paymentAttemptKey","sessionId"]);if(v.action!=="BOOKING_POLICY_PAYMENT_BOUND"||v.actor!=="PAYMENT"||!v.businessId||!v.requestId||p.paymentAttemptKey!=="jf-fee:"+v.requestId||typeof p.acceptanceId!=="string"||!/^booking-consent:[a-f0-9]{64}$/.test(p.acceptanceId))throw new AppError("Invalid payment acceptance record",503);string(p.sessionId,150);}
    if(table==="operations"&&["GEOGRAPHY_BUDGET","GEOGRAPHY_PROOF","RECEIPT_STATE","RECEIPT_KEY_REVOCATION"].includes(String(v.kind))){
        const p=record(v.payload);if(v.state!=="DONE"||v.attempts!==0||v.leaseUntil!==null)throw new AppError("Invalid security record",503);
        if(v.kind==="GEOGRAPHY_BUDGET"){keys(p,["entries"]);if(!Array.isArray(p.entries)||p.entries.length>100||p.entries.some(e=>!e||typeof e!=="object"||!("address" in e)||typeof e.address!=="string"||!/^[a-f0-9]{64}$/.test(e.address)||!("at" in e)||typeof e.at!=="string"||!Number.isFinite(Date.parse(e.at))))throw new AppError("Invalid address budget",503);}
        if(v.kind==="GEOGRAPHY_PROOF"){keys(p,["revision","point","offeringId","fulfillment","scope"]);string(p.revision,100);string(p.offeringId,100);const point=record(p.point);keys(point,["latitude","longitude"]);number(point.latitude,-90,90);number(point.longitude,-180,180);if(p.fulfillment!=="MOBILE"||typeof p.scope!=="string"||!/^[a-f0-9]{64}$/.test(p.scope)||!v.businessId)throw new AppError("Invalid eligibility scope",503);}
        if(v.kind==="RECEIPT_KEY_REVOCATION"){keys(p,["version","revoked","at"]);if(typeof p.version!=="string"||!/^[a-z0-9-]{1,40}$/.test(p.version)||p.revoked!==true||v.businessId!==null||typeof p.at!=="string"||!Number.isFinite(Date.parse(p.at)))throw new AppError("Invalid receipt key cutoff",503);}
        if(v.kind==="RECEIPT_STATE"){keys(p,["legacyDisabled","revoked","changedAt"]);if(p.legacyDisabled!==true||typeof p.revoked!=="boolean"||typeof p.changedAt!=="string"||!Number.isFinite(Date.parse(p.changedAt))||!v.businessId)throw new AppError("Invalid receipt revocation",503);}
    }
    if(table==="operations"&&(v.kind==="FINANCIAL_FACT"||v.kind==="FINANCIAL_STATE")){const p=record(v.payload);financialFacts(p.facts);if(!v.businessId||v.state!=="DONE")throw new AppError("Invalid financial scope",503);}
    if(table==="operations"&&v.kind==="EMAIL_RETIREMENT"){
        const p=record(v.payload);keys(p,["accountId","generation","retiredAt"]);string(p.accountId,100);string(p.generation,100);
        if(!/^email-retirement:[a-f0-9]{64}$/.test(v.id as string)||v.businessId!==null||v.state!=="DONE"||v.attempts!==0||v.leaseUntil!==null||typeof p.retiredAt!=="string"||!Number.isFinite(Date.parse(p.retiredAt)))throw new AppError("Invalid email retirement evidence",503);
    }
    if(table==="outbox"){if(!["PENDING","SENDING","SENT","FAILED"].includes(String(v.state)))throw new AppError("Invalid delivery state",503);if(v.failureCode!==undefined)string(v.failureCode,80);if(v.recipientAccountId!==undefined)string(v.recipientAccountId,100);if(v.emailGeneration!==undefined)string(v.emailGeneration,100);if(v.recipientReauthorized!==undefined&&typeof v.recipientReauthorized!=="boolean")throw new AppError("Invalid recipient authorization",503);if(v.createdAt!==undefined&&(typeof v.createdAt!=="string"||!Number.isFinite(Date.parse(v.createdAt))))throw new AppError("Invalid notification creation time",503);}
    if(table==="operations"&&v.kind==="REVIEW_REPORT"){reviewReport(v.payload);if(!v.businessId||v.state!=="DONE"||v.leaseUntil!==null)throw new AppError("Invalid report scope",503);}
    if(table==="operations"&&v.kind==="VERIFIED_REVIEW"){const r=verifiedReview(v.payload);if(v.id!=="review:"+r.requestId||!v.businessId||v.state!=="DONE"||v.leaseUntil!==null)throw new AppError("Invalid review scope",503);}
    if(table==="operations"&&v.kind==="APPOINTMENT"){const a=appointmentDocument(v.payload);if(v.businessId!==a.businessId||v.id!=="appointment:"+a.requestId||v.state!=="DONE")throw new AppError("Invalid appointment scope",503);}
    if(table==="appointmentSlots"){for(const k of ["businessId","requestId","resourceId"])string(v[k],100);if(v.units!==1||v.expiresAt!==null||!["CONFIRMED","RELEASED"].includes(String(v.status))||typeof v.start!=="string"||typeof v.end!=="string"||!Number.isFinite(Date.parse(v.start))||!(Date.parse(v.start)<Date.parse(v.end)))throw new AppError("Invalid replacement capacity",503);}
    if(table==="operations"&&v.kind==="QUOTE_WORKFLOW"){const h=quoteWorkflow(v.payload);if(v.id!=="quote-workflow:"+h.quoteId||!v.businessId||v.state!=="DONE"||v.leaseUntil!==null||v.attempts!==0||v.availableAt!==h.updatedAt)throw new AppError("Invalid quote history scope",503);}
    if(table==="operations"&&v.kind==="JOB_ARCHIVE"){const p=record(v.payload);keys(p,["requestId","actor","createdAt"]);string(p.requestId,100);string(p.actor,100);if(v.id!=="job-archive:"+p.requestId||!v.businessId||v.state!=="DONE"||v.attempts!==0||v.leaseUntil!==null||v.availableAt!==p.createdAt||typeof p.createdAt!=="string"||!Number.isFinite(Date.parse(p.createdAt))||new Date(p.createdAt).toISOString()!==p.createdAt)throw new AppError("Invalid appointment archive",503);}
    if(table==="operations"&&v.kind==="FREE_QUOTE"){const q=freeQuote(v.payload);if(q.id!==v.id||q.businessId!==v.businessId||v.state!=="DONE"||v.availableAt!==q.expiresAt)throw new AppError("Invalid free quote aggregate",503);}
    if(table==="rates"&&v.entries!==undefined){const entries=v.entries;if(!Array.isArray(entries)||entries.length>1000||entries.length!==v.count||entries.some(t=>typeof t!=="string"||!Number.isFinite(Date.parse(t))||new Date(t).toISOString()!==t))throw new AppError("Invalid rolling rate record",503);}
    if(table==="operations"&&String(v.kind).startsWith("ABUSE_")){const p=record(v.payload);if(!["ABUSE_BLOCK","ABUSE_REPORT","ABUSE_QUOTE","ABUSE_RETRY"].includes(String(v.kind))||v.state!=="DONE"||v.leaseUntil!==null||v.attempts!==0||!v.businessId)throw new AppError("Invalid abuse record",503);if(typeof v.availableAt!=="string"||!Number.isFinite(Date.parse(v.availableAt))||new Date(v.availableAt).toISOString()!==v.availableAt)throw new AppError("Invalid abuse expiry",503);string(p.requestId,100);keys(p,v.kind==="ABUSE_BLOCK"?["requestId","reason","actor","createdAt","active"]:v.kind==="ABUSE_REPORT"?["requestId","reason","actor","createdAt"]:v.kind==="ABUSE_QUOTE"?["requestId","quoteState"]:["requestId","payloadHash"]);if(v.kind==="ABUSE_RETRY"&&(typeof p.payloadHash!=="string"||!/^[a-f0-9]{64}$/.test(p.payloadHash)))throw new AppError("Invalid quote fingerprint",503);if(v.kind==="ABUSE_BLOCK"||v.kind==="ABUSE_REPORT"){if(!["SPAM","INAPPROPRIATE","MISLEADING","HARASSMENT","OTHER"].includes(String(p.reason)))throw new AppError("Invalid abuse reason",503);string(p.actor,100);if(typeof p.createdAt!=="string"||!Number.isFinite(Date.parse(p.createdAt))||v.kind==="ABUSE_BLOCK"&&typeof p.active!=="boolean")throw new AppError("Invalid abuse metadata",503);}if(v.kind==="ABUSE_QUOTE"&&!["PENDING","RESPONDED","DECLINED","COMPLETED","EXPIRED","CANCELLED"].includes(String(p.quoteState)))throw new AppError("Invalid quote guard state",503);}
    if (table === "businesses") {
        if(v.schedulingLegacy!==undefined)legacyScheduling(v.schedulingLegacy);
        if(v.maximumTravelMiles!==undefined)number(v.maximumTravelMiles,0.01,500);if(v.schedulingResourceId!==undefined)string(v.schedulingResourceId,100);
        if(v.storefrontHours!==undefined)hours(v.storefrontHours);
        if(v.publicGeography!==undefined)publicGeography(v.publicGeography);
        if(v.workerOnboardingVersion!==undefined&&v.workerOnboardingVersion!==2)throw new AppError("Invalid worker onboarding version",503);
        if(v.workerName!==undefined)string(v.workerName,120);
        if(v.declarations!==undefined)declarations(v.declarations);
        if(v.workerOnboardingVersion===2&&(v.addressPublic!==false||v.status==="PUBLISHED"&&(!v.workerName||!v.declarations)))throw new AppError("Incomplete or unsafe worker publication",503);
        const fields = ["name", "slug", "category", "description", "email", "phone", "address", "addressPublic", "city", "zip", "latitude", "longitude", "timeZone", "modes", "directory"];
        profile(Object.fromEntries(fields.map(k => [k, v[k]])),true);
        if (v.discoveryPoint !== undefined) {
            const point = record(v.discoveryPoint);
            number(point.latitude, -90, 90);
            number(point.longitude, -180, 180);
        }
        content(v.draft);
        if (v.published !== null)
            content(v.published);
        string(v.ownerId, 100);
        whole(v.revision, 0, 2147483647);
        if (!["DRAFT", "PUBLISHED", "SUSPENDED"].includes(String(v.status)))
            throw new AppError("Invalid stored publication state", 503);
    }
    if (table === "offerings") {
        const { id, businessId, ...fields } = v;
        offering(fields, string(businessId, 100), string(id, 100));
    }
    if (table === "resources") {
        whole(v.capacity, 1, 10000);
        hours(v.hours);
    }
    if (table === "accounts") {
        if(v.retiredEmail!==undefined){if(!v.deletedAt||typeof v.email!=="string"||!v.email.endsWith("@accounts.invalid"))throw new AppError("Invalid retired account identity",503);email(v.retiredEmail);}
        if(v.deletedAt!==undefined&&(typeof v.deletedAt!=="string"||!Number.isFinite(Date.parse(v.deletedAt))||new Date(v.deletedAt).toISOString()!==v.deletedAt))throw new AppError("Invalid deletion record",503);
        if (v.onboarding !== undefined) onboardingRecord(v.onboarding);
        email(v.email);
        if (typeof v.passwordHash !== "string" || !/^(?:scrypt-32768|scrypt-v2-32768-8-3):[A-Za-z0-9_-]+:[a-f0-9]{128}$/.test(v.passwordHash))
            throw new AppError("Invalid stored credential", 503);
    }
    if (table === "requests") {
        const c = record(v.contact);
        phone(c.phone);if(c.email!==undefined)email(c.email);
        string(c.name, 100);
        string(c.notes, v.mode === "QUOTE" ? 200 : 1000, false);
        string(c.address, 250, false);
        if (!["RENTAL", "SERVICE", "QUOTE", "RESERVATION"].includes(String(v.mode)))
            throw new AppError("Invalid stored request", 503);
        if (v.mode === "QUOTE" && (v.start !== null || v.end !== null))
            throw new AppError("Invalid quote schedule", 503);
        if (v.mode !== "QUOTE" && (typeof v.start !== "string" || typeof v.end !== "string" || !Number.isFinite(Date.parse(v.start)) || !(Date.parse(v.start) < Date.parse(v.end))))
            throw new AppError("Invalid stored interval", 503);
    }
    if (table === "refunds") {
        string(v.requestId, 100); string(v.paymentId, 100); string(v.reason, 100);
        if (!["REQUIRED", "SIMULATED_REFUNDED", "PROCESSING", "REFUNDED", "FAILED"].includes(String(v.state))
            || typeof v.createdAt !== "string" || !Number.isFinite(Date.parse(v.createdAt))
            || v.resolvedAt !== null && (typeof v.resolvedAt !== "string" || !Number.isFinite(Date.parse(v.resolvedAt))))
            throw new AppError("Invalid stored refund", 503);
        if (v.providerId !== undefined) string(v.providerId, 100);
        if (v.amountCents !== undefined) integer(v.amountCents);
    }
    if (table === "snapshots") {
        if(v.acceptedQuote!==undefined){const q=acceptedQuote(v.acceptedQuote);if(q.serviceId!==v.offeringId||q.fulfillment!==v.fulfillment||JSON.stringify(q.response.price)!==JSON.stringify(servicePrice(v.servicePrice))||v.mode!=="SERVICE"||v.platformFeeCents!==300)throw new AppError("Invalid accepted quote snapshot",503);}
        if (v.customerPhone !== undefined && phone(v.customerPhone) !== v.customerPhone)
            throw new AppError("Invalid stored contact phone", 503);
        if (v.underlyingSubtotalCents !== null)
            integer(v.underlyingSubtotalCents);
        if (v.unitAmountCents !== null)
            integer(v.unitAmountCents);
        integer(v.platformFeeCents);
        if (v.currency !== "USD" || v.recipient !== "JOBFRAY" || v.processingCostPayer !== "JOBFRAY" || ![200, 300, 400, 500].includes(v.platformFeeCents as number))
            throw new AppError("Invalid financial snapshot", 503);
        string(v.pricingPolicyVersion, 100);
        if ((v.priceKind === "UNKNOWN") !== (v.underlyingSubtotalCents === null))
            throw new AppError("Invalid stored pricing facts", 503);
        if (v.servicePrice !== undefined) {
            const p = servicePrice(v.servicePrice);
            if (v.mode !== "SERVICE" || v.quantity !== 1 || p.kind === "QUOTE_REQUIRED" || p.kind === "ESTIMATED" && (v.underlyingSubtotalCents !== null || v.unitAmountCents !== null || v.priceKind !== "UNKNOWN" || v.priceBasis !== null) || p.kind === "FIXED" && (p.cents !== v.underlyingSubtotalCents || p.cents !== v.unitAmountCents || v.priceKind !== "KNOWN" || v.priceBasis !== "FIXED")) throw new AppError("Invalid stored service pricing snapshot", 503);
        }
        recordedFee({ mode: v.mode, underlyingSubtotalCents: v.underlyingSubtotalCents, pricingPolicyVersion: v.pricingPolicyVersion, platformFeeCents: v.platformFeeCents });
        // Historical reads validate their recorded policy, never today's policy.
    }
    return input as Tables[K];
}
