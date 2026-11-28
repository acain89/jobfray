import { declarations } from "../domain/declarations";
import { servicePrice } from "../domain/service-catalog";
import { recordedFee } from "../domain/fee-policy";
import { onboardingRecord } from "../domain/onboarding";
import type { Table, Tables } from "./model";
import { record, integer } from "../domain/validation";
import { AppError, string, email, phone, profile, content, hours, offering, whole, number } from "./validation";
/** Validate stored JSON aggregates at the adapter boundary; malformed records fail closed. */
export function storedDocument<K extends Table>(table: K, input: unknown): Tables[K] {
    const v = record(input);
    string(v.id, 100);
    if ("businessId" in v && v.businessId !== null)
        string(v.businessId, 100);
    if (table === "businesses") {
        if(v.workerOnboardingVersion!==undefined&&v.workerOnboardingVersion!==2)throw new AppError("Invalid worker onboarding version",503);
        if(v.workerName!==undefined)string(v.workerName,120);
        if(v.declarations!==undefined)declarations(v.declarations);
        if(v.workerOnboardingVersion===2&&(v.addressPublic!==false||v.status==="PUBLISHED"&&(!v.workerName||!v.declarations)))throw new AppError("Incomplete or unsafe worker publication",503);
        const fields = ["name", "slug", "category", "description", "email", "phone", "address", "addressPublic", "city", "zip", "latitude", "longitude", "timeZone", "modes", "directory"];
        profile(Object.fromEntries(fields.map(k => [k, v[k]])));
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
        if (v.onboarding !== undefined) onboardingRecord(v.onboarding);
        email(v.email);
        if (typeof v.passwordHash !== "string" || !/^scrypt-32768:[A-Za-z0-9_-]+:[a-f0-9]{128}$/.test(v.passwordHash))
            throw new AppError("Invalid stored credential", 503);
    }
    if (table === "requests") {
        const c = record(v.contact);
        phone(c.phone);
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
