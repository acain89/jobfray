import { financialTotals } from "../domain/financial-facts";
import { supportedFinancialEvent,queueFinancial,observeFinancial } from "./financial-reconciliation";
import { refundAuthorized } from "./refund-authorization";
import { randomUUID } from "node:crypto";
import type { Repository } from "./repository";
import type { BookingService } from "./booking";
import type { Operation } from "./model";
import { audit, hash } from "./security";
import { AppError } from "./validation";
import { StripeAdapter } from "../integrations/stripe";
import { object, text } from "../integrations/http";
import {scanFinancialHistory,verifyHistoricalFinancial} from "./historical-financial";
export interface PaymentRunOptions {limit?:number;processRefunds?:boolean;recoveryLimit?:number;reconcileLimit?:number;historyLimit?:number;processEvents?:boolean;deadline?:number;includeProgress?:boolean}
/** Durable metadata only: never persist webhook bodies or card/customer details. */
export class PaymentOperations {
    constructor(private repo: Repository, private stripe: StripeAdapter, private booking: BookingService, private admins: readonly string[] = []) { }
    async receive(payload: string, signature: string, now: Date) {
        const event = this.stripe.envelope(payload, signature), id = "stripe-event:" + text(event.id), type = text(event.type), data = object(object(event.data).object);
        const digest = this.stripe.digest(payload);
        await this.repo.transaction([id], async (tx) => {
            const old = await tx.get("operations", id);
            if (old) {
                if (old.payload.digest !== digest)
                    throw new AppError("Event identity conflict", 409);
                return;
            }
            const supported = supportedFinancialEvent(type);
            await tx.put("operations", { id, businessId: null, kind: supported ? type === "checkout.session.completed"?"PAYMENT_EVENT":"FINANCIAL_EVENT" : "PAYMENT_ALERT", state: supported ? "PENDING" : type.startsWith("charge.dispute.")?"FAILED":"DONE", availableAt: now.toISOString(), attempts: 0, leaseUntil: null, payload: { eventId: text(event.id), type, objectId: text(data.id), digest } });
            if (type.startsWith("charge.dispute."))
                await audit(tx, null, "PAYMENT_DISPUTE:" + text(event.id), "STRIPE", now);
        });
        return { accepted: true };
    }
    private async reconcileFinancial(now:Date,limit:number,historyLimit=5,deadline=performance.now()+90000){
      // Cursor advances across immutable payment identities, including historical transactions.
      const identities=historyLimit?await this.repo.transaction(["financial-scan"],async tx=>{const cursor=await tx.get("operations","financial-scan"),rows=await tx.find("events",{},{limit:historyLimit,afterId:typeof cursor?.payload.afterId==="string"?cursor.payload.afterId:undefined});await tx.put("operations",{id:"financial-scan",businessId:null,kind:"FINANCIAL_SCAN",state:"DONE",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{afterId:rows.length===historyLimit?rows.at(-1)!.id:""}});return [...new Set(rows.map(e=>e.providerId))];}):[];
      for(const pi of identities){const old=await this.repo.transaction([],tx=>tx.get("operations","financial:"+hash(pi)));if(!old||Date.parse(String(old.payload.lastObservedAt))<now.getTime()-86400000)await queueFinancial(this.repo,pi,now);}
      if(!limit||performance.now()>=deadline)return 0;
      const jobs=await this.repo.transaction(["financial-event-claim"],async tx=>{const options={limit,orderBy:"availableAt" as const,oneOf:{field:"kind",values:["FINANCIAL_EVENT","FINANCIAL_RECONCILE"]}},pending=await tx.find("operations",{state:"PENDING"},{...options,ranges:[{field:"availableAt",operator:"lte",value:now.toISOString()}]}),running=await tx.find("operations",{state:"RUNNING"},{...options,ranges:[{field:"leaseUntil",operator:"lte",value:now.toISOString()}]});const result:Operation[]=[];for(const old of [...running,...pending].slice(0,limit)){if(old.attempts>=20){await tx.put("operations",{...old,state:"FAILED",leaseUntil:null});continue;}const r={...old,state:"RUNNING" as const,attempts:old.attempts+1,leaseToken:randomUUID(),leaseUntil:new Date(now.getTime()+60000).toISOString()};await tx.put("operations",r);result.push(r);}return result;});
      for(const job of jobs){if(performance.now()>deadline){await this.defer(job,now);continue;}let done=false;try{const locator=job.kind==="FINANCIAL_EVENT"?await this.stripe.financialLocator(text(job.payload.type),text(job.payload.objectId)):{paymentId:text(job.payload.paymentId)};
        if(locator.sessionId){const status=await this.stripe.status(locator.sessionId);if(status.paid){const p=await this.stripe.paid(locator.sessionId,text(job.payload.eventId));await this.booking.acceptVerifiedPayment(p,now);await queueFinancial(this.repo,p.paymentId,now);done=true;}else if(status.status==="expired"||String(job.payload.type).endsWith("failed")){done=true;}else throw new AppError("Financial state pending",409);}
        else {const pi=text(locator.paymentId);if(String(job.payload.type)==="payment_intent.payment_failed"){const state=await this.stripe.paymentState(pi);if(state.status!=="succeeded"){const binding=await this.repo.transaction([],async tx=>({r:await tx.get("requests",state.requestId),snap:await tx.find("snapshots",{requestId:state.requestId})}));const {r,snap}=binding;if(!r?.paymentIntentId||snap.length!==1||snap[0]!.platformFeeCents!==state.amountCents)throw new AppError("Failed payment binding mismatch",403);await this.stripe.paymentBinding(r.paymentIntentId,pi,r.id,state.amountCents);await this.repo.transaction(["attempt:"+pi],async tx=>{const id="payment-attempt:"+hash(pi+":"+state.status);if(!await tx.get("operations",id))await tx.put("operations",{id,businessId:r.businessId,kind:"PAYMENT_ATTEMPT",state:"DONE",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{paymentId:pi,requestId:r.id,status:state.status,amountCents:state.amountCents}});});done=true;}}if(!done){const facts=await this.stripe.facts(pi);const r=await this.repo.transaction([],tx=>tx.get("requests",facts.requestId));if(!r?.paymentIntentId)throw new AppError("Unbound provider payment",409);const verified=await this.stripe.paid(r.paymentIntentId,"financial-verified:"+facts.paymentId);if(verified.paymentId!==facts.paymentId)throw new AppError("Payment identity mismatch",403);await this.booking.acceptVerifiedPayment(verified,now);const owned=await this.repo.transaction([],async tx=>(await tx.get("operations",job.id))?.leaseToken===job.leaseToken);if(!owned)continue;await observeFinancial(this.repo,()=>this.stripe.facts(facts.paymentId),facts.paymentId,now);done=true;}}
      }catch{/* retry bounded; no provider/private payload logging */}await this.repo.transaction([job.id],async tx=>{const current=await tx.get("operations",job.id);if(!current||current.leaseToken!==job.leaseToken||current.state!=="RUNNING")return;await tx.put("operations",{...current,state:done?"DONE":current.attempts>=20?"FAILED":"PENDING",leaseUntil:null,availableAt:new Date(now.getTime()+Math.min(3600000,30000*2**Math.min(current.attempts,7))).toISOString(),payload:{...current.payload,...(!done?{failure:"RECONCILIATION_REQUIRED"}:{})}});});}
      return jobs.length;
    }
    private async defer(job:Operation,now:Date){await this.repo.transaction([job.id],async tx=>{const row=await tx.get("operations",job.id);if(row?.state==="RUNNING"&&row.leaseToken===job.leaseToken)await tx.put("operations",{...row,state:"PENDING",attempts:Math.max(0,row.attempts-1),leaseUntil:null,availableAt:now.toISOString()});});}
    reconcileDue(now:Date,limit=1,deadline=Infinity){if(!Number.isInteger(limit)||limit<1||limit>50)throw new AppError("Invalid reconciliation limit");return this.reconcileFinancial(now,limit,0,deadline);}
    scanHistory(now:Date,limit=100){return scanFinancialHistory(this.repo,now,limit);}
    verifyHistory(now:Date){return verifyHistoricalFinancial(this.repo,id=>this.stripe.facts(id),now);}
    async track(sessionId: string, businessId: string, expiresAt: string, now: Date) {
        const id = "checkout:" + sessionId;
        await this.repo.transaction([id], async (tx) => { const request=(await tx.find("requests",{businessId,paymentIntentId:sessionId},{limit:1}))[0];if(request&&(await tx.get("operations","checkout-create:"+request.id))?.payload.version===2)return;if (!await tx.get("operations", id))
            await tx.put("operations", { id, businessId, kind: "CHECKOUT_RECONCILE", state: "PENDING", availableAt: now.toISOString(), attempts: 0, leaseUntil: null, payload: { sessionId, expiresAt } }); });
    }
    async run(now: Date, options: PaymentRunOptions = {}):Promise<{operations:number;refunds:number;progress?:{refundRows:number}}> {
        const limit = options.limit ?? 50;
        if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new AppError("Invalid financial batch limit");
        const began = performance.now(), currentNow = () => new Date(now.getTime() + performance.now() - began),deadline=options.deadline??Infinity,recoveryLimit=options.recoveryLimit??Math.min(limit*5,50),reconcileLimit=options.reconcileLimit??Math.min(limit,5),historyLimit=options.historyLimit??5;
        for(const value of [recoveryLimit,reconcileLimit,historyLimit])if(!Number.isInteger(value)||value<0||value>50)throw new AppError("Invalid financial workload limit");if(Number.isNaN(deadline))throw new AppError("Invalid financial deadline");
        if(recoveryLimit&&performance.now()<deadline)await this.booking.recoverCheckouts(currentNow(),recoveryLimit,deadline);
        if((reconcileLimit||historyLimit)&&performance.now()<deadline)await this.reconcileFinancial(now,reconcileLimit,historyLimit,deadline);
        const batch = options.processEvents===false||performance.now()>=deadline?[]:await this.repo.transaction(["provider-worker-claim"], async (tx) => {
            const pending = await tx.find("operations", { state: "PENDING" }, { limit, orderBy:"availableAt", oneOf: { field: "kind", values: ["PAYMENT_EVENT", "CHECKOUT_RECONCILE"] }, ranges: [{ field: "availableAt", operator: "lte", value: now.toISOString() }] }), interrupted = await tx.find("operations", { state: "RUNNING" }, { limit, orderBy:"availableAt", oneOf: { field: "kind", values: ["PAYMENT_EVENT", "CHECKOUT_RECONCILE"] }, ranges: [{ field: "leaseUntil", operator: "lte", value: now.toISOString() }] });
            const rows = [...interrupted, ...pending].filter(x => ["PAYMENT_EVENT", "CHECKOUT_RECONCILE"].includes(x.kind)).slice(0, limit);
            const claimed: Operation[] = [];
            for (const row of rows) {
                if (row.attempts >= 20) { await tx.put("operations", { ...row, state: "FAILED", leaseUntil: null }); continue; }
                const value = { ...row, state: "RUNNING" as const, leaseUntil: new Date(now.getTime() + 60000).toISOString(), leaseToken: randomUUID(), attempts: row.attempts + 1 };
                await tx.put("operations", value);
                claimed.push(value);
            }
            return claimed;
        });
        for (const row of batch) {
            if(performance.now()-began>120000||performance.now()>=deadline){await this.defer(row,currentNow());continue;}
            const owned=await this.repo.transaction([row.id],async tx=>{const current=await tx.get("operations",row.id);if(!current||current.leaseToken!==row.leaseToken||current.state!=="RUNNING")return false;await tx.put("operations",{...current,leaseUntil:new Date(currentNow().getTime()+60000).toISOString()});return true;});
            if(!owned)continue;
            let complete = false;
            try {
                const sessionId = text(row.payload.sessionId ?? row.payload.objectId), status = await this.stripe.status(sessionId);
                if (status.paid) {
                    const payment = await this.stripe.paid(sessionId, typeof row.payload.eventId === "string" ? row.payload.eventId : "reconcile_" + sessionId);
                    // Recover interruption after provider creation but before local identity binding.
                    const tenant = await this.repo.transaction([], async (tx) => (await tx.get("requests", payment.requestId))?.businessId);
                    if (tenant)
                        await this.repo.transaction(["tenant:" + tenant], async (tx) => { const request = await tx.get("requests", payment.requestId), prepared = await tx.get("operations", "checkout-create:" + payment.requestId); if (request && !request.paymentIntentId && prepared?.payload.amountCents === payment.amountCents) {
                            await tx.put("requests", { ...request, paymentIntentId: sessionId });
                            await tx.put("operations", { ...prepared, state: "DONE", payload: { ...prepared.payload, sessionId } });
                            await audit(tx, tenant, "CHECKOUT_BINDING_RECOVERED", "WORKER", currentNow(), request.id);
                        } });
                    await this.booking.acceptVerifiedPayment(payment, currentNow());
                    await queueFinancial(this.repo,payment.paymentId,currentNow());
                    complete = true;
                }
                else if (row.kind === "PAYMENT_EVENT")
                    throw new AppError("Payment not yet settled", 409);
                else if (Date.parse(text(row.payload.expiresAt)) <= currentNow().getTime()) {
                    if(status.status==="expired")complete=true;
                    else if(status.status==="open"){await this.stripe.expire(sessionId);const closed=await this.stripe.status(sessionId);complete=closed.status==="expired"&&!closed.paid;}
                    // A completed but unpaid session may still settle; keep durable reconciliation alive.
                }
            }
            catch { /* durable retry, sanitized operational state */ }
            await this.repo.transaction([row.id], async (tx) => { const current = await tx.get("operations", row.id); if (!current || current.leaseToken !== row.leaseToken)
                return; await tx.put("operations", { ...current, state: complete ? "DONE" : row.attempts >= 20 ? "FAILED" : "PENDING", leaseUntil: null, availableAt: new Date(now.getTime() + Math.min(3600000, 30000 * 2 ** Math.min(row.attempts, 7))).toISOString() }); });
        }
        const refunds = options.processRefunds === false||performance.now()>=deadline ? [] : await this.repo.transaction(["refund-scan"], async tx => {
            const cursor = await tx.get("operations", "refund-scan");
            const afterId = typeof cursor?.payload.afterId === "string" ? cursor.payload.afterId : "";
            const rows = await tx.find("refunds", {}, { limit, afterId, oneOf: { field: "state", values: ["REQUIRED", "PROCESSING"] } });
            // Advance independently of lease/due state; bounded pages eventually visit every candidate.
            await tx.put("operations", { id: "refund-scan", businessId: null, kind: "REFUND_SCAN_CURSOR", state: "DONE", availableAt: now.toISOString(), attempts: 0, leaseUntil: null, payload: { afterId: rows.length === limit ? rows.at(-1)!.id : "" } });
            return rows;
        });
        let refundAttempts = 0;
        for (const row of refunds) {
            if (refundAttempts >= limit||performance.now()-began>180000||performance.now()>=deadline) break;
            const job = "refund-operation:" + row.id;
            const claimed = await this.repo.transaction([job, "refund-payment:" + row.paymentId], async (tx) => {
                const current = await tx.get("refunds", row.id), old = await tx.get("operations", job), at = currentNow();
                if (!current || !["REQUIRED", "PROCESSING"].includes(current.state) || old?.state === "FAILED" || old?.state === "DONE"
                    || old?.leaseUntil && Date.parse(old.leaseUntil) > at.getTime() || old && Date.parse(old.availableAt) > at.getTime()) return null;
                const original = (await tx.find("events", { businessId: current.businessId, requestId: current.requestId, providerId: current.paymentId }, { limit: 1 }))[0];
                const request = await tx.get("requests", current.requestId);
                const peers = await tx.find("refunds", { paymentId: current.paymentId });
                const canonical = [...peers].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))[0];
                const authorized = await refundAuthorized(tx, current, this.admins)
                    && original?.currency === "USD" && [200, 300, 400, 500].includes(original.amountCents)
                    && request?.businessId === current.businessId && canonical?.id === current.id
                    && !peers.some(peer => peer.id !== current.id && (peer.providerId || peer.state === "REFUNDED"));
                const exhausted = (old?.attempts ?? 0) >= 20;
                if (!authorized || exhausted) {
                    await tx.put("refunds", { ...current, state: "FAILED" });
                    await tx.put("operations", { id: job, businessId: current.businessId, kind: "REFUND", state: "FAILED", attempts: old?.attempts ?? 0, availableAt: at.toISOString(), leaseUntil: null, payload: { ...old?.payload, startedAt: old?.payload.startedAt ?? at.toISOString(), failure: authorized ? "RETRY_LIMIT" : "REFUND_AUTHORIZATION" } });
                    await audit(tx, current.businessId, authorized ? "REFUND_RETRY_LIMIT" : "REFUND_AUTHORIZATION_REJECTED", "WORKER", at, current.requestId);
                    return null;
                }
                const operation: Operation = { id: job, businessId: current.businessId, kind: "REFUND", state: "RUNNING", availableAt: at.toISOString(), attempts: (old?.attempts ?? 0) + 1, leaseToken: randomUUID(), leaseUntil: new Date(at.getTime() + 60000).toISOString(), payload: { ...old?.payload, startedAt: old?.payload.startedAt ?? at.toISOString() } };
                await tx.put("operations", operation);
                return { refund: current, operation, amountCents: original!.amountCents };
            });
            if (!claimed)
                continue;
            refundAttempts++;
            try {
                const currentRefund = claimed.refund,generation=Number(claimed.operation.payload.retryGeneration??0),key="jf-refund:"+hash(currentRefund.id+(generation?":"+generation:""));
                const facts=await observeFinancial(this.repo,()=>this.stripe.refundPlan(currentRefund.paymentId,currentRefund.requestId,claimed.amountCents,currentRefund.providerId),currentRefund.paymentId,currentNow()),totals=financialTotals(facts);
                if(totals.refundRestricted)throw new AppError("Disputed funds require administrator review",409);
                if(claimed.operation.payload.retryRequested){const previous=facts.refunds.find(r=>r.id===currentRefund.providerId);if(!previous||!["failed","canceled"].includes(previous.status))throw new AppError("Prior refund is not authoritatively failed",409);const priorId=currentRefund.providerId;delete currentRefund.providerId;await this.repo.transaction([job],async tx=>{const op=await tx.get("operations",job);if(!op||op.leaseToken!==claimed.operation.leaseToken||op.state!=="RUNNING")throw new AppError("Refund lease changed",409);await tx.put("refunds",currentRefund);await tx.put("operations",{...op,payload:{...op.payload,retryRequested:false,priorProviderId:priorId??null}});await audit(tx,row.businessId,"REFUND_RETRY_VERIFIED:"+priorId,"WORKER",currentNow(),row.requestId);});}
                const recovered=facts.refunds.find(r=>r.key===key);if(!currentRefund.providerId&&!recovered&&totals.pendingRefundCents>0)throw new AppError("Pending provider refund requires reconciliation",409);const providerId=currentRefund.providerId??recovered?.id;
                const priorAmount=claimed.operation.payload.amountCents;
                const amount=providerId?facts.refunds.find(r=>r.id===providerId)?.amountCents:typeof priorAmount==="number"?priorAmount:totals.remainingRefundableCents;
                if(!providerId&&totals.refundedCents===claimed.amountCents){await this.repo.transaction([job],async tx=>{const op=await tx.get("operations",job),r=await tx.get("refunds",row.id);if(op&&op.leaseToken===claimed.operation.leaseToken&&op.state==="RUNNING"&&r){await tx.put("refunds",{...r,state:"REFUNDED",amountCents:0,providerStatus:"externally_satisfied",resolvedAt:currentNow().toISOString()});await tx.put("operations",{...op,state:"DONE",leaseUntil:null});await audit(tx,row.businessId,"REFUND_EXTERNALLY_SATISFIED","WORKER",currentNow(),row.requestId);}});continue;}
                // After retention, reads may recover a lost refund response; a new POST may not.
                if(!providerId&&currentNow().getTime()-Date.parse(text(claimed.operation.payload.startedAt))>=23*3600000){
                    await this.repo.transaction([job],async tx=>{const op=await tx.get("operations",job),r=await tx.get("refunds",row.id);if(!op||op.leaseToken!==claimed.operation.leaseToken||op.state!=="RUNNING"||!r)return;await tx.put("operations",{...op,state:"FAILED",leaseUntil:null,payload:{...op.payload,failure:"REFUND_IDEMPOTENCY_WINDOW"}});await tx.put("refunds",{...r,state:"FAILED"});await audit(tx,row.businessId,"REFUND_PROVIDER_OUTCOME_REVIEW","WORKER",currentNow(),row.requestId);});
                    continue;
                }
                if(!amount||amount>claimed.amountCents||!providerId&&amount>totals.remainingRefundableCents)throw new AppError("Refund balance unavailable",409);
                await this.repo.transaction([job],async tx=>{const op=await tx.get("operations",job);if(!op||op.leaseToken!==claimed.operation.leaseToken||op.state!=="RUNNING")throw new AppError("Refund lease changed",409);await tx.put("operations",{...op,payload:{...op.payload,amountCents:amount}});});
                const result = providerId ? await this.stripe.refundStatus(providerId) : await this.stripe.refund(currentRefund.paymentId,key,amount);
                if ("paymentId" in result && result.paymentId !== row.paymentId)
                    throw new AppError("Refund identity mismatch", 403);
                await this.repo.transaction([job, "tenant:" + row.businessId], async (tx) => { const current = await tx.get("refunds", row.id); if (!current)
                    return; const operation = (await tx.get("operations", job))!;
                    if (operation.leaseToken !== claimed.operation.leaseToken || operation.state !== "RUNNING") return;
                    const state = amount!==result.amountCents?"FAILED":result.state === "succeeded" ? "REFUNDED" : ["pending","requires_action"].includes(result.state) ? "PROCESSING" : "FAILED"; await tx.put("refunds", { ...current, providerId: result.id,amountCents:result.amountCents,providerStatus:result.state, state, resolvedAt: state === "REFUNDED" ? currentNow().toISOString() : null });
                    if (state === "REFUNDED") {
                        const request = await tx.get("requests", current.requestId);
                        if (request?.businessId === current.businessId) {
                            const primary = request.settledPaymentId
                                ? (await tx.find("refunds", { businessId: current.businessId, requestId: current.requestId, paymentId: request.settledPaymentId }))[0]
                                : { state: "REFUNDED" };
                            // Project the settled charge separately from any duplicate-charge refund.
                            await tx.put("requests", { ...request, payment: primary?.state === "REFUNDED" ? "REFUNDED" : primary ? "REFUND_REQUIRED" : "SUCCEEDED" });
                        }
                    }
                    await tx.put("operations", { ...operation, state: state === "PROCESSING" ? "PENDING" : state === "FAILED" ? "FAILED" : "DONE", leaseUntil: null, availableAt: new Date(currentNow().getTime() + Math.min(3600000, 30000 * 2 ** Math.min(operation.attempts, 7))).toISOString() }); await audit(tx, row.businessId, "REFUND_PROVIDER:" + state+":"+result.amountCents, "WORKER", currentNow(), row.requestId); });
                await queueFinancial(this.repo,row.paymentId,currentNow());
            }
            catch {
                await this.repo.transaction([job], async tx => {
                    const operation = await tx.get("operations", job), current = await tx.get("refunds", row.id);
                    if (!operation || !current || operation.leaseToken !== claimed.operation.leaseToken || operation.state !== "RUNNING") return;
                    const exhausted = operation.attempts >= 20;
                    if (exhausted) await tx.put("refunds", { ...current, state: "FAILED" });
                    await tx.put("operations", { ...operation, state: exhausted ? "FAILED" : "PENDING", leaseUntil: null, availableAt: new Date(currentNow().getTime() + Math.min(3600000, 30000 * 2 ** Math.min(operation.attempts, 7))).toISOString() });
                });
            }
        }
        return { operations: batch.length, refunds: refundAttempts,...(options.includeProgress?{progress:{refundRows:refunds.length}}:{}) };
    }
}
