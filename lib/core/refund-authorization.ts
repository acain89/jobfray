import type { Refund } from "./model";
import type { Transaction } from "./repository";

export const ADMIN_REFUND_REASONS = ["LEGAL_REQUIREMENT", "PROVIDER_REQUIREMENT", "DISCRETIONARY", "DUPLICATE_CHARGE", "JF_FULFILLMENT_FAILURE"] as const;
export const AUTOMATIC_REFUND_REASONS = ["JF_ALLOCATION_MISSING", "PAYMENT_AMOUNT_MISMATCH", "DUPLICATE_CHARGE", "HOLD_EXPIRED", "BUSINESS_UNAVAILABLE"] as const;
export type AdminRefundReason = typeof ADMIN_REFUND_REASONS[number];
export type RefundReason = AdminRefundReason | typeof AUTOMATIC_REFUND_REASONS[number];
export const isAdminRefundReason = (value: string): value is AdminRefundReason => ADMIN_REFUND_REASONS.some(reason => reason === value);
export const isAutomaticRefundReason = (value: string): value is typeof AUTOMATIC_REFUND_REASONS[number] => AUTOMATIC_REFUND_REASONS.some(reason => reason === value);
export const refundAuthorizationAction = (refund: { id: string; reason: RefundReason }) => "REFUND_AUTHORIZED:" + refund.id + ":" + refund.reason;
/** A reason alone is never authority. Evidence is immutable, tenant/request bound and issuer checked. */
export async function refundAuthorized(tx: Transaction, refund: Refund, admins: readonly string[]): Promise<boolean> {
    const reason = refund.reason, automatic = isAutomaticRefundReason(reason);
    if (!isAutomaticRefundReason(reason) && !isAdminRefundReason(reason)) return false;
    const evidence = await tx.find("audits", { businessId: refund.businessId, requestId: refund.requestId });
    for (const entry of evidence) {
        // Retain compatibility with pre-contract evidence, bound to the original issuance time.
        const exact = entry.action === refundAuthorizationAction({ id: refund.id, reason });
        const legacy = entry.at === refund.createdAt;
        if (automatic && entry.actor === "PAYMENT" && (exact || legacy && entry.action === "REFUND_REQUIRED:" + refund.reason)) return true;
        if (isAdminRefundReason(refund.reason) && (exact || legacy && entry.action === "REFUND_REQUESTED:" + refund.reason)) {
            const account = await tx.get("accounts", entry.actor);
            if (!account?.verifiedAt || !admins.includes(account.email)) continue;
            const request = await tx.get("requests", refund.requestId);
            if (request?.businessId !== refund.businessId) continue;
            const payments = await tx.find("events", { businessId: refund.businessId, requestId: refund.requestId });
            const identities = [...new Set(payments.map(payment => payment.providerId))];
            // Administrative authority does not override ambiguous or different payment identities.
            if ((request.settledPaymentId ?? (identities.length === 1 ? identities[0] : null)) === refund.paymentId) return true;
        }
    }
    return false;
}
