/** Synthetic pre-v3 quote records only; never used by the application or a provider. */
import { randomUUID } from "node:crypto";
import type { Repository } from "../lib/core/repository";
import type { Business, Offering, Selection, Snapshot, RequestRecord } from "../lib/core/model";
import type { PaymentIntent } from "../lib/core/providers";
import { hash } from "../lib/core/security";
import { requestCapability } from "../lib/core/request-capability";
import { LEGACY_FEE_POLICY } from "../lib/domain/fee-policy";
import { historicalPlatformFee } from "../lib/domain/fee-policy";
import { storedDocument } from "../lib/core/documents";
import { AppError, selection } from "../lib/core/validation";

/** Only transforms first inserts in isolated historical test fixtures; never updates history. */
export function historicalFeeRepository(repo: Repository): Repository {
    return { transaction: (locks, fn) => repo.transaction(locks, tx => fn({ ...tx, put: async (table, row) => {
        if (table === "snapshots") { const s = storedDocument("snapshots", row); await tx.put("snapshots", { ...s, pricingPolicyVersion: LEGACY_FEE_POLICY, platformFeeCents: historicalPlatformFee(s.mode, s.underlyingSubtotalCents), policyDisclosureVersion: "jf-facilitation-v1" }); }
        else await tx.put(table, row);
    } })) };
}

export async function historicalQuoteCheckout(f: { repo: Repository; business: Business; offering: Offering }, input: Selection, capability: string, key: string, now: Date, browser: string, sessionId?: string) {
    const s = selection(input), id = randomUUID(), token = "synthetic-historical-" + randomUUID(), expiresAt = new Date(now.getTime() + 900000).toISOString();
    if (s.mode !== "QUOTE" || s.businessId !== f.business.id || s.offeringId !== f.offering.id || !s.photos.length || s.startLocal || s.endLocal) throw Error("Invalid historical quote fixture");
    const intent: PaymentIntent = { id: sessionId ?? "mock_quote_" + id, requestId: id, amountCents: 300, currency: "USD", idempotencyKey: "historical-quote:" + id };
    const snapshot: Snapshot = { id: randomUUID(), businessId: f.business.id, offeringId: f.offering.id, requestId: id, mode: "QUOTE", fulfillment: s.fulfillment, quantity: 1, partySize: 1, durationUnits: null, durationUnit: null, priceKind: "UNKNOWN", priceBasis: null, unitAmountCents: null, underlyingSubtotalCents: null, platformFeeCents: 300, pricingPolicyVersion: LEGACY_FEE_POLICY, currency: "USD", recipient: "JOBFRAY", processingCostPayer: "JOBFRAY", createdAt: now.toISOString(), priceLabel: "Variable price - arrange the underlying price directly with the business", customerPhone: s.contact.phone, policyDisclosureVersion: "jf-facilitation-v1" };
    const request: RequestRecord = { id, businessId: f.business.id, offeringId: f.offering.id, mode: "QUOTE", fulfillment: s.fulfillment, idempotencyKey: key, payloadHash: hash(JSON.stringify(s)), paymentIntentId: intent.id, browserHash: hash(browser), status: "PENDING_PAYMENT", payment: "CREATED", start: null, end: null, expiresAt, contact: s.contact, photos: s.photos, confirmationHash: hash(token), reference: "JF-" + id, offeringName: f.offering.name, businessName: f.business.name, businessPhone: f.business.phone, businessEmail: f.business.email, businessAddress: "", timeZone: f.business.timeZone, instructions: "", createdAt: now.toISOString(), confirmedAt: null, priceLabel: "", refundReason: null };
    await f.repo.transaction(["tenant:" + f.business.id], async tx => {
        await requestCapability(tx, capability, f.business.id, browser, now);
        for (const photo of s.photos) {
            const image = await tx.get("media", photo);
            if (!image || image.businessId !== f.business.id || image.capabilityHash !== hash(capability)) throw new AppError("Invalid historical quote image");
            if ((await tx.find("requests", { businessId: f.business.id }, { containsPhoto: photo, limit: 1 })).length) throw new AppError("Image already belongs to another request");
        }
        await tx.put("requests", request); await tx.put("snapshots", snapshot);
    });
    return { requestId: id, confirmationToken: token, snapshot, status: request.status, historicalIntent: intent };
}
