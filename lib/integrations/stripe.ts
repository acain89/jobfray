import {BOOKING_POLICY_HREF} from "../policies/booking-consent";
import {financialFacts,type FinancialFacts,type BalanceFact,type ProviderRefund,type ProviderDispute} from "../domain/financial-facts";
import { BOOKING_FEE_POLICY, QUOTE_UNAVAILABLE, recordedFee } from "../domain/fee-policy";
import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import type { PaymentAdapter, PaymentIntent, VerifiedPayment } from "../core/providers";
import { AppError } from "../core/validation";
import { disclosureForPolicy } from "../core/model";
import { request, object, text, form, networkTransport, type Transport } from "./http";
export interface StripeConfig {
    key: string;
    webhookSecrets: readonly string[];
    account: string;
    live: boolean;
    origin: string;
    integrationId: string;
}
export const STRIPE_API_VERSION = "2026-11-18.endive";
export class StripeAdapter implements PaymentAdapter {
    constructor(private config: StripeConfig, private transport: Transport = networkTransport, private clock: () => number = Date.now) {
        if (!/^acct_[a-zA-Z0-9]+$/.test(config.account) || !config.webhookSecrets.length || new URL(config.origin).protocol !== "https:" ||
            !(new RegExp("^(sk|rk)_" + (config.live ? "live" : "test") + "_")).test(config.key))
            throw new Error("Invalid Stripe configuration");
    }
    private async api(path: string, method = "GET", data?: Record<string, string>, key?: string, version=STRIPE_API_VERSION) { return object(await request(this.transport, "https://api.stripe.com/v1/" + path, { method, headers: { Authorization: "Bearer " + this.config.key, "Stripe-Version": version, ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...(key ? { "Idempotency-Key": key } : {}) }, ...(data ? { body: form(data) } : {}) })); }
    private async account() { const account = await this.api("account"); if (account.id !== this.config.account)
        throw new AppError("Stripe account mismatch", 502); }
    prepare(input: Omit<PaymentIntent, "id">): Omit<PaymentIntent,"id"> {
        if (input.currency !== "USD" || input.mode === "QUOTE") throw new AppError(input.mode === "QUOTE" ? QUOTE_UNAVAILABLE : "Invalid platform fee");
        recordedFee({ mode: input.mode ?? "SERVICE", underlyingSubtotalCents: input.underlyingSubtotalCents ?? null, pricingPolicyVersion: input.pricingPolicyVersion ?? BOOKING_FEE_POLICY, platformFeeCents: input.amountCents });
        const providerExpiresAt = input.providerExpiresAt ?? Math.floor(this.clock() / 1000) + 1800;
        if (!Number.isSafeInteger(providerExpiresAt) || providerExpiresAt < Math.floor(this.clock() / 1000) + 1800 || providerExpiresAt > Math.floor(this.clock() / 1000) + 86400)
            throw new AppError("Invalid provider checkout expiry");
        return {...input,providerExpiresAt,providerApiVersion:STRIPE_API_VERSION,providerAccount:this.config.account,providerLive:this.config.live,providerParameters:{
            mode: "payment", "allowed_payment_method_types[0]": "card", "wallet_options[link][display]": "never",
            "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(input.amountCents), "line_items[0][price_data][product_data][name]": (input.pricingPolicyVersion ?? BOOKING_FEE_POLICY) === BOOKING_FEE_POLICY ? "JobFray appointment booking fee" : "JobFray platform facilitation fee", "line_items[0][quantity]": "1",
            ...((input.pricingPolicyVersion ?? BOOKING_FEE_POLICY) === BOOKING_FEE_POLICY ? { "metadata[jobfray_pricing_policy]": BOOKING_FEE_POLICY } : {}), "metadata[jobfray_request_id]": input.requestId, "payment_intent_data[metadata][jobfray_request_id]": input.requestId, "client_reference_id": input.requestId,
            "custom_text[submit][message]": (input.pricingPolicyVersion??BOOKING_FEE_POLICY)===BOOKING_FEE_POLICY?"Your $3 booking fee is nonrefundable if you cancel, except as required by law. Worker cancellations and verified no-shows qualify for a refund. Pay your service provider directly.\n[Terms of Service]("+this.config.origin+BOOKING_POLICY_HREF+") | [Cancellation & Refund Policy]("+this.config.origin+BOOKING_POLICY_HREF+"#cancellations-refunds)":disclosureForPolicy(input.pricingPolicyVersion??BOOKING_FEE_POLICY,input.policyDisclosureVersion).slice(0,1200), success_url: this.config.origin + "/confirmation", cancel_url: this.config.origin + "/confirmation", expires_at: String(providerExpiresAt),
            "automatic_tax[enabled]": "false", "adaptive_pricing[enabled]": "false", allow_promotion_codes: "false", integration_identifier: this.config.integrationId,
        }};
    }
    async create(input: Omit<PaymentIntent, "id">): Promise<PaymentIntent> {
        const prepared=input.providerParameters?input:this.prepare(input);
        this.checkoutContext(prepared);
        if(!prepared.providerApiVersion||!prepared.providerParameters)throw new AppError("Checkout request is not prepared",503);
        await this.account();
        const session=await this.api("checkout/sessions","POST",prepared.providerParameters,input.idempotencyKey,prepared.providerApiVersion);
        this.assertSession(session, input.requestId, input.amountCents);
        const url = new URL(text(session.url));
        if (url.protocol !== "https:" || url.hostname !== "checkout.stripe.com")
            throw new AppError("Invalid checkout destination", 502);
        return { ...prepared, id: text(session.id), checkoutUrl: url.href };
    }
    async inspect(id:string,input:Omit<PaymentIntent,"id">){
        this.checkoutContext(input);
        await this.account();
        const s=await this.api("checkout/sessions/"+encodeURIComponent(id)+"?expand[]=payment_intent");
        this.assertSession(s,input.requestId,input.amountCents);
        // Explicit closure can report an earlier expiration. Never accept a deadline beyond protection.
        if(s.id!==id||input.providerExpiresAt!==undefined&&(!Number.isSafeInteger(s.expires_at)||Number(s.expires_at)<=0||Number(s.expires_at)>input.providerExpiresAt))throw new AppError("Checkout identity mismatch",403);
        const p=s.payment_intent&&typeof s.payment_intent==="object"?object(s.payment_intent):null;
        // Authentication/confirmation may already be in flight when expiration wins the UI race.
        // Only terminal unpaid intent states (or no intent) permit capacity release.
        const paymentPending=typeof s.payment_intent==="string"||Boolean(p&&!["canceled","requires_payment_method"].includes(String(p.status)));
        let checkoutUrl:string|undefined;
        if(s.status==="open"&&typeof s.url==="string"){const u=new URL(s.url);if(u.protocol!=="https:"||u.hostname!=="checkout.stripe.com")throw new AppError("Invalid checkout destination",502);checkoutUrl=u.href;}
        return {status:text(s.status),paid:s.payment_status==="paid",paymentPending,...(checkoutUrl?{checkoutUrl}:{})};
    }
    /** Bounded, account-scoped discovery. An incomplete scan never means no session exists. */
    async findCheckout(input:Omit<PaymentIntent,"id">,startedAt:string):Promise<PaymentIntent|null>{
        this.checkoutContext(input);
        await this.account();let after="";let found:PaymentIntent|null=null;
        const from=Math.floor(Date.parse(startedAt)/1000)-300;
        if(!Number.isSafeInteger(from))throw new AppError("Invalid checkout recovery window",409);
        // A creation can only have been dispatched before the immutable customer deadline.
        const until=(input.providerExpiresAt??from+3900)+300;
        for(let page=0;page<10;page++){
            const result=await this.api("checkout/sessions?limit=100&created[gte]="+from+"&created[lte]="+until+(after?"&starting_after="+encodeURIComponent(after):""));
            if(!Array.isArray(result.data)||typeof result.has_more!=="boolean")throw new AppError("Invalid checkout recovery page",502);
            for(const raw of result.data){const s=object(raw);if(object(s.metadata??{}).jobfray_request_id!==input.requestId)continue;this.assertSession(s,input.requestId,input.amountCents);if(found&&found.id!==s.id)throw new AppError("Multiple provider sessions require review",409);found={...input,id:text(s.id)};}
            if(!result.has_more)return found;
            const next=text(object(result.data.at(-1)).id);if(next===after)throw new AppError("Checkout recovery cursor did not advance",502);after=next;
        }
        throw new AppError("Checkout recovery scan requires operator review",409);
    }
    private checkoutContext(input:Omit<PaymentIntent,"id">){
        if(input.providerAccount!==undefined&&input.providerAccount!==this.config.account||input.providerLive!==undefined&&input.providerLive!==this.config.live)throw new AppError("Original checkout provider configuration requires review",409);
    }
    private assertSession(s: Record<string, unknown>, id: string, amount?: number) {
        const methods = s.payment_method_types;
        if (s.livemode !== this.config.live || s.mode !== "payment" || s.currency !== "usd" || s.client_reference_id !== id || object(s.metadata).jobfray_request_id !== id || s.subscription || !Array.isArray(methods) || methods.some(m => m !== "card") || !methods.includes("card") || typeof s.amount_total !== "number" || !Number.isSafeInteger(s.amount_total) || ![200, 300, 400, 500].includes(s.amount_total) || (amount !== undefined && s.amount_total !== amount))
            throw new AppError("Checkout identity or environment mismatch", 403);
    }
    envelope(payload: string, signature: string): Record<string, unknown> {
        if (Buffer.byteLength(payload) > 1000000)
            throw new AppError("Webhook too large", 413);
        if(signature.length>4096)throw new AppError("Unverified payment event",403);
        const parts = signature.split(","), stamp = parts.find(p => p.startsWith("t="))?.slice(2), macs = parts.filter(p => p.startsWith("v1=")).map(p => p.slice(3));
        if (!stamp || !/^\d+$/.test(stamp) || Math.abs(this.clock() / 1000 - Number(stamp)) > 300)
            throw new AppError("Unverified payment event", 403);
        const valid = this.config.webhookSecrets.some(secret => { const expected = createHmac("sha256", secret).update(stamp + "." + payload).digest(); return macs.some(mac => /^[a-f0-9]{64}$/.test(mac) && timingSafeEqual(expected, Buffer.from(mac, "hex"))); });
        if (!valid)
            throw new AppError("Unverified payment event", 403);
        const e = object(JSON.parse(payload));
        if(e.api_version!==undefined&&e.api_version!==STRIPE_API_VERSION)throw new AppError("Unsupported Stripe event API version",403);
        if (e.livemode !== this.config.live || (e.account !== undefined && e.account !== this.config.account) || typeof e.id !== "string" || !e.id.startsWith("evt_"))
            throw new AppError("Payment event environment mismatch", 403);
        return e;
    }
    async verify(payload: string, signature: string): Promise<VerifiedPayment> {
        const event = this.envelope(payload, signature);
        if (event.type !== "checkout.session.completed")
            throw new AppError("Event does not confirm payment");
        const supplied = object(object(event.data).object);
        return this.paid(text(supplied.id), text(event.id));
    }
    async paid(id: string, eventId = "reconcile_" + id): Promise<VerifiedPayment> {
        await this.account();
        const session = await this.api("checkout/sessions/" + encodeURIComponent(id) + "?expand[]=payment_intent.latest_charge");
        if (session.id !== id)
            throw new AppError("Checkout identity mismatch", 403);
        const requestId = text(object(session.metadata).jobfray_request_id);
        this.assertSession(session, requestId);
        const pi = object(session.payment_intent), charge = object(pi.latest_charge), details = object(charge.payment_method_details);
        if (session.payment_status !== "paid" || pi.status !== "succeeded" || pi.currency !== "usd" || pi.livemode !== this.config.live || pi.amount !== session.amount_total || pi.amount_received !== session.amount_total || pi.application || pi.transfer_data || pi.on_behalf_of || pi.application_fee_amount || charge.application || charge.transfer || charge.transfer_data || charge.on_behalf_of || charge.application_fee || object(pi.metadata).jobfray_request_id !== requestId || charge.payment_intent !== pi.id || charge.livemode !== this.config.live || charge.paid !== true || charge.currency !== "usd" || charge.amount !== session.amount_total || !["card"].includes(String(details.type)) || object(details.card).brand === "link")
            throw new AppError("Payment is not verified", 409);
        if(charge.created!==undefined&&(!Number.isSafeInteger(charge.created)||Number(charge.created)*1000>this.clock()+5000))throw new AppError("Invalid payment occurrence",403);
        return { eventId, intentId: id, paymentId: text(pi.id), requestId, amountCents: session.amount_total as number, currency: "USD",...(typeof charge.created==="number"?{occurredAt:new Date(charge.created*1000).toISOString()}:{}) };
    }
    async status(id: string) { await this.account(); const s = await this.api("checkout/sessions/" + encodeURIComponent(id)); if (s.id !== id || s.livemode !== this.config.live)
        throw new AppError("Checkout environment mismatch", 403); return { status: text(s.status), paid: s.payment_status === "paid" }; }
    async expire(id: string, idempotencyKey="jf-expire:"+id) { await this.account(); await this.api("checkout/sessions/" + encodeURIComponent(id) + "/expire", "POST", {}, idempotencyKey); }
    async refund(paymentId: string, key: string, amountCents?:number) { await this.account(); const result = await this.api("refunds", "POST", { payment_intent: paymentId, reason: "requested_by_customer",...(amountCents!==undefined?{amount:String(amountCents)}:{}),"metadata[jobfray_refund_key]":key }, key); if (result.payment_intent !== paymentId || result.currency !== "usd" || !["pending", "requires_action", "succeeded", "failed", "canceled"].includes(String(result.status)))
        throw new AppError("Refund identity mismatch", 502); if(!Number.isSafeInteger(result.amount)||Number(result.amount)<=0)throw new AppError("Invalid refund amount",502);return { id: text(result.id), state: text(result.status),amountCents:Number(result.amount) }; }
    async refundStatus(id: string) { await this.account(); const result = await this.api("refunds/" + encodeURIComponent(id)); if (result.id !== id || result.currency !== "usd" || !["pending", "requires_action", "succeeded", "failed", "canceled"].includes(String(result.status)))
        throw new AppError("Refund identity mismatch", 502); if(!Number.isSafeInteger(result.amount)||Number(result.amount)<=0)throw new AppError("Invalid refund amount",502);return { id: text(result.id), paymentId: text(result.payment_intent), state: text(result.status),amountCents:Number(result.amount) }; }
    /** Event payloads supply locators only; state always comes from fresh account-scoped reads. */
    async financialLocator(type:string,id:string):Promise<{paymentId?:string;sessionId?:string}> {await this.account();if(type.startsWith("checkout.session."))return {sessionId:id};if(type.startsWith("payment_intent."))return {paymentId:id};const path=type.startsWith("refund.")||type==="charge.refund.updated"?"refunds/":type.startsWith("charge.dispute.")?"disputes/":"charges/";const value=await this.api(path+encodeURIComponent(id));if(value.id!==id||value.livemode!==undefined&&value.livemode!==this.config.live)throw new AppError("Financial event identity mismatch",403);const pi=value.payment_intent;if(typeof pi==="string")return {paymentId:pi};const charge=typeof value.charge==="string"?await this.api("charges/"+encodeURIComponent(value.charge)):value;if(charge.livemode!==this.config.live)throw new AppError("Charge environment mismatch",403);return {paymentId:text(charge.payment_intent)};}
    async facts(paymentId:string):Promise<FinancialFacts>{
      await this.account();const p=await this.api("payment_intents/"+encodeURIComponent(paymentId)+"?expand[]=latest_charge.balance_transaction");const c=object(p.latest_charge);const requestId=text(object(p.metadata).jobfray_request_id);const routes=(v:Record<string,unknown>)=>{if(v.application||v.transfer_data||v.on_behalf_of||v.application_fee||v.application_fee_amount||v.destination||v.transfer)throw new AppError("Unsupported routed funds",403);};routes(p);routes(c);
      if(p.id!==paymentId||p.livemode!==this.config.live||p.currency!=="usd"||p.status!=="succeeded"||p.amount_received!==p.amount||c.payment_intent!==paymentId||c.livemode!==this.config.live||c.currency!=="usd"||c.amount!==p.amount||c.paid!==true||object(c.payment_method_details).type!=="card")throw new AppError("Financial identity mismatch",403);
      const chargeId=text(c.id);
      const list=async(path:string)=>{const data:unknown[]=[];let after="";for(let page=0;page<10;page++){const value=await this.api(path+(after?"&starting_after="+encodeURIComponent(after):""));if(!Array.isArray(value.data)||typeof value.has_more!=="boolean")throw new AppError("Invalid provider page",502);data.push(...value.data);if(!value.has_more)return {data};const next=text(object(value.data.at(-1)).id);if(next===after)throw new AppError("Provider cursor did not advance",502);after=next;}throw new AppError("Financial provider pagination requires attention",409);};
      const refundList=await list("refunds?charge="+encodeURIComponent(chargeId)+"&limit=100"),disputeList=await list("disputes?charge="+encodeURIComponent(chargeId)+"&limit=100");
      const balances:BalanceFact[]=[];let balanceComplete=true,reads=0;
      const balance=async(raw:unknown,source:string,category:BalanceFact["category"])=>{if(!raw){balanceComplete=false;return;}if(typeof raw==="string"&&++reads>12){balanceComplete=false;return;}const b=typeof raw==="string"?await this.api("balance_transactions/"+encodeURIComponent(raw)):object(raw);if(b.currency!=="usd"||b.source!==source||category==="PAYMENT"&&b.amount!==p.amount||!Number.isSafeInteger(b.amount)||!Number.isSafeInteger(b.fee)||!Number.isSafeInteger(b.net)||!Number.isSafeInteger(b.available_on))throw new AppError("Balance identity mismatch",403);const id=text(b.id);if(!balances.some(v=>v.id===id))balances.push({id,source,category,amountCents:Number(b.amount),feeCents:Number(b.fee),netCents:Number(b.net),availableAt:new Date(Number(b.available_on)*1000).toISOString(),status:text(b.status)});};
      await balance(c.balance_transaction,chargeId,"PAYMENT");const processingExpenseCents=balances.find(b=>b.category==="PAYMENT")?.feeCents??null,refunds:ProviderRefund[]=[],disputes:ProviderDispute[]=[];
      for(const value of refundList.data){const r=object(value);routes(r);if(r.charge!==chargeId||r.payment_intent!==null&&r.payment_intent!==undefined&&r.payment_intent!==paymentId||r.currency!=="usd")throw new AppError("Refund identity mismatch",403);refunds.push({id:text(r.id),amountCents:Number(r.amount),status:text(r.status),key:r.metadata&&typeof object(r.metadata).jobfray_refund_key==="string"?String(object(r.metadata).jobfray_refund_key):null});if(r.balance_transaction)await balance(r.balance_transaction,text(r.id),"REFUND");else if(r.status==="succeeded")balanceComplete=false;if(r.failure_balance_transaction)await balance(r.failure_balance_transaction,text(r.id),"REFUND");}
      for(const value of disputeList.data){const d=object(value);if(d.charge!==chargeId||d.payment_intent!==null&&d.payment_intent!==undefined&&d.payment_intent!==paymentId||d.livemode!==this.config.live||d.currency!=="usd"||!Array.isArray(d.balance_transactions))throw new AppError("Dispute identity mismatch",403);const due=object(d.evidence_details??{}).due_by;disputes.push({id:text(d.id),amountCents:Number(d.amount),status:text(d.status),refundable:d.is_charge_refundable===true,dueAt:typeof due==="number"?new Date(due*1000).toISOString():null});for(const b of d.balance_transactions)await balance(b,text(d.id),"DISPUTE");}
      return financialFacts({requestId,paymentId,chargeId,amountCents:p.amount,currency:"USD",refunds,disputes,balances,processingExpenseCents,balanceComplete});
    }
    async paymentBinding(sessionId:string,paymentId:string,requestId:string,amount:number){await this.account();const s=await this.api("checkout/sessions/"+encodeURIComponent(sessionId)+"?expand[]=payment_intent");this.assertSession(s,requestId,amount);if(s.id!==sessionId||(typeof s.payment_intent==="string"?s.payment_intent:object(s.payment_intent).id)!==paymentId)throw new AppError("Payment session binding mismatch",403);}
    async paymentState(id:string){await this.account();const p=await this.api("payment_intents/"+encodeURIComponent(id));if(p.id!==id||p.livemode!==this.config.live||p.currency!=="usd"||!Number.isSafeInteger(p.amount)||p.application||p.transfer_data||p.on_behalf_of||p.application_fee_amount)throw new AppError("Payment identity mismatch",403);return {requestId:text(object(p.metadata).jobfray_request_id),amountCents:Number(p.amount),status:text(p.status)};}
    async refundPlan(paymentId:string,requestId:string,amountCents:number,providerId?:string){const f=await this.facts(paymentId);if(providerId&&!f.refunds.some(r=>r.id===providerId))throw new AppError("Saved refund identity unavailable",403);if(f.requestId!==requestId||f.amountCents!==amountCents)throw new AppError("Refund payment binding mismatch",403);return f;}
    digest(payload: string) { return createHash("sha256").update(payload).digest("hex"); }
}
