import { appointmentDocument } from "../domain/appointments";
import type { Refund } from "./model";
import type { Transaction } from "./repository";

export const ADMIN_REFUND_REASONS = ["LEGAL_REQUIREMENT", "PROVIDER_REQUIREMENT", "DISCRETIONARY", "DUPLICATE_CHARGE", "JF_FULFILLMENT_FAILURE"] as const;
export const AUTOMATIC_REFUND_REASONS = ["JF_ALLOCATION_MISSING", "PAYMENT_AMOUNT_MISMATCH", "DUPLICATE_CHARGE", "HOLD_EXPIRED", "BUSINESS_UNAVAILABLE"] as const;
export type AdminRefundReason = typeof ADMIN_REFUND_REASONS[number];
export type RefundReason = "WORKER_CANCELLED" | "WORKER_NO_SHOW" | AdminRefundReason | typeof AUTOMATIC_REFUND_REASONS[number];
export const isAdminRefundReason = (value: string): value is AdminRefundReason => ADMIN_REFUND_REASONS.some(reason => reason === value);
export const isAutomaticRefundReason = (value: string): value is typeof AUTOMATIC_REFUND_REASONS[number] => AUTOMATIC_REFUND_REASONS.some(reason => reason === value);
export const refundAuthorizationAction = (refund: { id: string; reason: RefundReason }) => "REFUND_AUTHORIZED:" + refund.id + ":" + refund.reason;
/** A reason alone is never authority. Evidence is immutable, tenant/request bound and issuer checked. */
export async function refundAuthorized(tx: Transaction, refund: Refund, admins: readonly string[]): Promise<boolean> {
    const reason = refund.reason, automatic = isAutomaticRefundReason(reason);
    const lifecycle=reason==="WORKER_CANCELLED"||reason==="WORKER_NO_SHOW";
    if (!isAutomaticRefundReason(reason) && !isAdminRefundReason(reason) && !lifecycle) return false;
    const evidence = await tx.find("audits", { businessId: refund.businessId, requestId: refund.requestId });
    for (const entry of evidence) {
        if(lifecycle&&entry.action===refundAuthorizationAction({id:refund.id,reason})){
            const r=await tx.get("requests",refund.requestId),b=await tx.get("businesses",refund.businessId),a=await tx.get("accounts",entry.actor),op=await tx.get("operations","appointment:"+refund.requestId);if(!r?.confirmedAt||r.businessId!==refund.businessId||!a?.verifiedAt||!op)continue;
            const payments=await tx.find("events",{businessId:refund.businessId,requestId:r.id}),ids=[...new Set(payments.map(e=>e.providerId))];if((r.settledPaymentId??(ids.length===1?ids[0]:null))!==refund.paymentId)continue;
            const p=appointmentDocument(op.payload),action=reason==="WORKER_CANCELLED"?"WORKER_CANCELLED":"NO_SHOW_APPROVED";
            if(p.businessId===refund.businessId&&p.requestId===r.id&&p.history.some(e=>e.action===action&&e.actor===a.id)&&(reason==="WORKER_CANCELLED"?b?.ownerId===a.id&&p.state==="WORKER_CANCELLED":(admins.includes(a.retiredEmail??a.email)||evidence.some(e=>e.actor===a.id&&e.at===entry.at&&e.action==="REFUND_ADMINISTRATOR_BOUND:"+refund.id))&&p.state==="NO_SHOW_VERIFIED"&&p.claim?.status==="APPROVED"))return true;
        }
        // Retain compatibility with pre-contract evidence, bound to the original issuance time.
        const exact = entry.action === refundAuthorizationAction({ id: refund.id, reason });
        const legacy = entry.at === refund.createdAt;
        if (automatic && entry.actor === "PAYMENT" && (exact || legacy && entry.action === "REFUND_REQUIRED:" + refund.reason)) return true;
        if (isAdminRefundReason(refund.reason) && (exact || legacy && entry.action === "REFUND_REQUESTED:" + refund.reason)) {
            const account = await tx.get("accounts", entry.actor);
            if (!account?.verifiedAt || !(admins.includes(account.retiredEmail??account.email)||evidence.some(e=>e.actor===account.id&&e.at===entry.at&&e.action==="REFUND_ADMINISTRATOR_BOUND:"+refund.id))) continue;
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
