import {administratorAllowed} from "./administrator-identity";
import {retentionBatch} from "./retention";
import { isAdminRefundReason, refundAuthorizationAction } from "./refund-authorization";
import { randomUUID } from "node:crypto";
import type { Repository } from "./repository";
import { AppError, string } from "./validation";
import { session, audit } from "./security";
export async function adminOverview(repo: Repository, token: string | undefined, admins: readonly string[], now: Date, cursors: {
    business?: string | undefined;
    refund?: string | undefined;
} = {}) {
    return repo.transaction([], async (tx) => {
        const { account } = await session(tx, token, now);
        if (!administratorAllowed(account,admins))
            throw new AppError("Forbidden", 403);
        const businesses = await tx.find("businesses", {}, { limit: 100, afterId: cursors.business }), refunds = await tx.find("refunds", {}, { limit: 100, afterId: cursors.refund });
        return { alerts: await tx.find("operations", { state: "FAILED" }, { limit: 100 }), businesses: businesses.map(b => ({ id: b.id, name: b.name, status: b.status })), refunds, businessCursor: cursors.business ?? null, refundCursor: cursors.refund ?? null, nextBusinessCursor: businesses.length === 100 ? businesses.at(-1)!.id : null, nextRefundCursor: refunds.length === 100 ? refunds.at(-1)!.id : null };
    });
}
export async function requestRefund(repo: Repository, token: string | undefined, admins: readonly string[], businessId: string, requestId: string, reason: string, now: Date) {
    if (!isAdminRefundReason(reason))
        throw new AppError("Invalid remediation reason");
    return repo.transaction(["tenant:" + businessId], async (tx) => {
        const { account } = await session(tx, token, now);
        if (!administratorAllowed(account,admins))
            throw new AppError("Forbidden", 403);
        const request = await tx.get("requests", requestId);
        if (!request || request.businessId !== businessId)
            throw new AppError("Request not found", 404);
        const events = await tx.find("events", { businessId, requestId });
        const identities = [...new Set(events.map(e => e.providerId))];
        if (!request.settledPaymentId && identities.length > 1)
            throw new AppError("Historical payment identity requires operator reconciliation", 409);
        const payment = events.find(e => e.providerId === (request.settledPaymentId ?? identities[0]));
        if (!payment || payment.currency !== "USD" || ![200, 300, 400, 500].includes(payment.amountCents))
            throw new AppError("No verified payment exists");
        const previous = (await tx.find("refunds", { businessId, requestId, paymentId: payment.providerId }))[0];
        if (previous)
            return previous;
        const refund = { id: randomUUID(), businessId, requestId, paymentId: payment.providerId, reason, state: "REQUIRED" as const, createdAt: now.toISOString(), resolvedAt: null };
        await tx.put("refunds", refund);
        await tx.put("requests", { ...request, payment: "REFUND_REQUIRED", refundReason: reason });
        await audit(tx, businessId, refundAuthorizationAction(refund), account.id, now, requestId);
        await audit(tx,businessId,"REFUND_ADMINISTRATOR_BOUND:"+refund.id,account.id,now,requestId);
        return refund;
    });
}
export async function simulateRefund(repo: Repository, token: string | undefined, admins: readonly string[], refundId: string, now: Date) {
    string(refundId, 80);
    return repo.transaction(["refund:" + refundId], async (tx) => {
        const { account } = await session(tx, token, now);
        if (!administratorAllowed(account,admins))
            throw new AppError("Forbidden", 403);
        const refund = await tx.get("refunds", refundId);
        if (!refund)
            throw new AppError("Refund not found", 404);
        if (refund.state === "SIMULATED_REFUNDED")
            return { simulated: true };
        await tx.put("refunds", { ...refund, state: "SIMULATED_REFUNDED", resolvedAt: now.toISOString() });
        await audit(tx, refund.businessId, "REFUND_SIMULATED", account.id, now, refund.requestId);
        return { simulated: true };
    });
}
/** Retention cleanup is repository-local. Financial snapshots, confirmations and audits are never deleted. */
export async function cleanup(repo:Repository,now:Date){
 const result=await retentionBatch(repo,now,{execute:true,limit:100});
 return {...result,removed:result.removed};
}
