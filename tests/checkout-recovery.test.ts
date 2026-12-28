import test from "node:test";
import assert from "node:assert/strict";
import {modernAppointmentFixture} from "./appointment-fixtures";
import {input,now} from "./provider-fixtures";
import {MemoryRepository} from "../lib/core/repository";
import {BookingService} from "../lib/core/booking";
import {PaymentOperations} from "../lib/core/payment-operations";
import {financialWorker} from "../lib/core/financial-worker";
import {deleteAccount} from "../lib/core/account-deletion";
import {retryOperational} from "../lib/core/operational-admin";
import {StripeAdapter} from "../lib/integrations/stripe";
import {createRequestCapability} from "../lib/core/request-capability";
import {bookingAcceptance} from "../lib/policies/booking-consent";
import type {CheckoutInput,PaymentIntent,VerifiedPayment} from "../lib/core/providers";
import type {FinancialFacts,ProviderRefund} from "../lib/domain/financial-facts";

const key="synthetic-confirmation-signing-key-123456789";
const later=(minutes:number)=>new Date(now.getTime()+minutes*60000);
/** Complete deterministic provider ledger. Never uses network, environment credentials or a database. */
class Provider extends StripeAdapter {
    at=now;
    sessions=new Map<string,PaymentIntent>();
    states=new Map<string,{status:string;paid:boolean;paymentPending?:boolean}>();
    verified=new Map<string,VerifiedPayment>();
    refunds=new Map<string,ProviderRefund&{paymentId:string}>();
    posts:CheckoutInput[]=[];
    refundKeys:string[]=[];
    expirationKeys:string[]=[];
    failCreate:"before"|"after"|null=null;
    unavailable=false; failExpire=false; failFind=false; failRefund:"before"|"after"|null=null;
    refundState="succeeded";
    beforeCreate:(()=>Promise<void>)|undefined;
    onExpire:(()=>void)|undefined;
    constructor(){super({key:"sk_test_synthetic_recovery",account:"acct_recovery",origin:"https://jobfray.example.test",live:false,integrationId:"synthetic",webhookSecrets:["whsec_synthetic"]},async()=>{throw Error("Network forbidden in recovery fixture");},()=>now.getTime());}
    override prepare(v:CheckoutInput){return {...v,providerApiVersion:"synthetic-frozen-v1",providerParameters:{request:v.requestId,amount:String(v.amountCents),expires:String(v.providerExpiresAt),origin:"https://jobfray.example.test"}};}
    override async create(v:CheckoutInput){this.check();this.posts.push(structuredClone(v));await this.beforeCreate?.();const failure=this.failCreate;this.failCreate=null;if(failure==="before")throw Error("Request interrupted before provider execution");const existing=[...this.sessions.values()].find(s=>s.idempotencyKey===v.idempotencyKey);if(existing){assert.deepEqual(existing.providerParameters,v.providerParameters);return existing;}const s={...structuredClone(v),id:"cs_"+v.requestId,checkoutUrl:"https://checkout.stripe.com/c/pay/"+v.requestId};this.sessions.set(s.id,s);this.states.set(s.id,{status:"open",paid:false});if(failure==="after")throw Error("Provider created session; response lost");return s;}
    check(){if(this.unavailable)throw Error("Provider unavailable");}
    override async findCheckout(v:CheckoutInput){this.check();if(this.failFind)throw Error("Incomplete provider lookup");return [...this.sessions.values()].find(s=>s.requestId===v.requestId)??null;}
    override async inspect(id:string,v:CheckoutInput){this.check();const s=this.sessions.get(id);assert.equal(s?.requestId,v.requestId);assert.equal(s?.amountCents,v.amountCents);const state=this.states.get(id)!;if(!state.paid&&state.status==="open"&&s!.providerExpiresAt!*1000<=this.at.getTime())this.states.set(id,{status:"expired",paid:false});return {...this.states.get(id)!,paymentPending:this.states.get(id)?.paymentPending??false,checkoutUrl:s!.checkoutUrl!};}
    override async status(id:string){this.check();return this.states.get(id)??{status:"expired",paid:false};}
    override async expire(id:string,idempotencyKey?:string){this.check();if(idempotencyKey)this.expirationKeys.push(idempotencyKey);this.onExpire?.();if(this.failExpire||this.states.get(id)?.paid)throw Error("Expiration raced payment or failed");this.states.set(id,{status:"expired",paid:false});}
    pay(id:string,at:Date){const s=this.sessions.get(id)!;const p:VerifiedPayment={eventId:"reconcile_"+id,intentId:id,paymentId:"pi_"+id,requestId:s.requestId,amountCents:s.amountCents,currency:"USD",occurredAt:at.toISOString()};this.verified.set(id,p);this.states.set(id,{status:"complete",paid:true});return p;}
    override async paid(id:string,eventId?:string){this.check();const p=this.verified.get(id);if(!p)throw Error("Not paid");return {...p,...(eventId?{eventId}:{})};}
    override async facts(paymentId:string):Promise<FinancialFacts>{this.check();const p=[...this.verified.values()].find(p=>p.paymentId===paymentId);if(!p)throw Error("Unknown payment");return {requestId:p.requestId,paymentId,chargeId:"ch_"+paymentId,amountCents:p.amountCents,currency:"USD",refunds:[...this.refunds.values()].filter(r=>r.paymentId===paymentId).map(({id,amountCents,status,key})=>({id,amountCents,status,key})),disputes:[],balances:[],processingExpenseCents:null,balanceComplete:false};}
    override async refundPlan(paymentId:string,requestId:string,amount:number){const f=await this.facts(paymentId);assert.equal(f.requestId,requestId);assert.equal(f.amountCents,amount);return f;}
    override async refund(paymentId:string,key:string,amount=300){this.check();this.refundKeys.push(key);const failure=this.failRefund;this.failRefund=null;if(failure==="before")throw Error("Refund request interrupted");let r=[...this.refunds.values()].find(r=>r.key===key);if(!r){r={id:"re_"+key,paymentId,amountCents:amount,status:this.refundState,key};this.refunds.set(r.id,r);}if(failure==="after")throw Error("Refund response lost");return {id:r.id,amountCents:r.amountCents,state:r.status};}
    override async refundStatus(id:string){this.check();const r=this.refunds.get(id)!;return {id,paymentId:r.paymentId,amountCents:r.amountCents,state:r.status};}
}

async function setup(){
    const f=await modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:25000});
    const provider=new Provider(),booking=new BookingService(f.repo,f.geo,provider,key,"v1",{},true);
    const selection=input(f),checkout=await booking.checkout(selection,f.capability,"recovery-initial",now,"synthetic-browser-capability-binding");
    await booking.acceptPolicy(checkout.requestId,checkout.confirmationToken,bookingAcceptance(),now);
    const operations=new PaymentOperations(f.repo,provider,booking);
    const start=(at=now)=>{provider.at=at;return booking.intent(checkout.requestId,checkout.confirmationToken,at);};
    const run=async(at:Date)=>{provider.at=at;await operations.run(at);};
    const op=()=>f.repo.transaction([],tx=>tx.get("operations","checkout-create:"+checkout.requestId));
    const allocation=async()=>(await f.repo.transaction([],tx=>tx.find("allocations",{requestId:checkout.requestId})))[0]!;
    const receipt=(at=now)=>booking.confirmation(checkout.confirmationToken,at);
    return {...f,provider,booking,checkout,selection,operations,start,run,op,allocation,receipt};
}
type Fixture=Awaited<ReturnType<typeof setup>>;
async function compete(f:Fixture,at:Date){const cap=(await createRequestCapability(f.repo,f.business.id,"synthetic-browser-capability-binding",at)).capability;return f.booking.checkout(f.selection,cap,"competing-customer",at,"synthetic-browser-capability-binding");}
async function requiredRefund(f:Fixture){const s=await f.start();const event=f.provider.pay(s.id,later(16));await f.booking.acceptVerifiedPayment(event,later(16));return (await f.repo.transaction([],tx=>tx.find("refunds",{requestId:f.checkout.requestId})))[0]!;}

test("normal $3 booking confirms one appointment and immutable payment record",async()=>{const f=await setup(),s=await f.start();assert.equal(s.amountCents,300);assert.equal(s.providerExpiresAt,Math.floor(now.getTime()/1000)+2760);f.provider.pay(s.id,later(1));await f.run(later(1));assert.equal((await f.receipt(later(1))).paymentResolution,"CONFIRMED");assert.equal((await f.allocation()).status,"CONFIRMED");assert.equal(f.provider.posts.length,1);});

test("whole-second provider timestamps do not reject a fast payment for a millisecond-precision request",async()=>{const f=await setup();await f.booking.reconcile(later(16));const at=new Date(later(16).getTime()+500),r=await f.booking.checkout(f.selection,f.capability,"fractional-request",at,"synthetic-browser-capability-binding");const s=await f.booking.intent(r.requestId,r.confirmationToken,at,bookingAcceptance());const event=f.provider.pay(s.id,new Date(Math.floor(at.getTime()/1000)*1000));await f.booking.acceptVerifiedPayment(event,new Date(at.getTime()+500));assert.equal((await f.booking.confirmation(r.confirmationToken,new Date(at.getTime()+500))).paymentResolution,"CONFIRMED");});

test("hold expiry before initiation is unpaid, without a provider call or a permanent verification screen",async()=>{const f=await setup();await assert.rejects(f.start(later(16)),/hold has ended/);await f.booking.reconcile(later(16));assert.equal((await f.receipt(later(16))).paymentResolution,"UNPAID");assert.equal((await f.allocation()).status,"RELEASED");assert.equal(f.provider.posts.length,0);});

test("database wait time cannot resurrect an expired allocation before payment preparation",async()=>{const f=await setup(),transaction=f.repo.transaction.bind(f.repo);f.repo.transaction=async(locks,fn)=>{if(locks.includes("tenant:"+f.business.id))await new Promise(resolve=>setTimeout(resolve,25));return transaction(locks,fn);};await assert.rejects(f.start(new Date(later(15).getTime()-5)),/hold has ended|no longer reserved/);f.repo.transaction=transaction;assert.equal(await f.op(),null);assert.equal(f.provider.posts.length,0);assert.equal((await f.allocation()).expiresAt,later(15).toISOString());});

test("browser closes before payment initiation: receipt resumes without repeating consent",async()=>{const f=await setup();const r=await f.receipt();assert.equal(r.paymentResolution,"NOT_STARTED");assert.ok("canContinuePayment" in r&&r.canContinuePayment);const s=await f.start(later(2));assert.ok(s.checkoutUrl);assert.equal((await f.receipt(later(2))).paymentResolution,"PAYABLE");});

for(const failure of ["before","after"] as const)test("browser/network interruption "+failure+" provider execution recovers without another session",async()=>{const f=await setup();f.provider.failCreate=failure;await assert.rejects(f.start(),/checking your payment/);assert.equal((await f.op())?.state,"PENDING");await f.run(later(1));assert.equal((await f.op())?.payload.phase,"PAYABLE");assert.equal(f.provider.sessions.size,1);assert.equal(f.provider.posts.length,failure==="after"?1:2);assert.deepEqual(f.provider.posts[0],f.provider.posts.at(-1));});

test("duplicate customer creation requests hold one processing lease",async()=>{const f=await setup();let enter!:()=>void,release!:()=>void;const entered=new Promise<void>(r=>enter=r),blocked=new Promise<void>(r=>release=r);f.provider.beforeCreate=async()=>{enter();await blocked;};const first=f.start();await entered;await assert.rejects(f.start(),/checking/);assert.equal(f.provider.posts.length,1);release();await first;assert.equal(f.provider.sessions.size,1);});

test("concurrent recovery workers cannot independently create replacement sessions",async()=>{const f=await setup();f.provider.failCreate="before";await assert.rejects(f.start());await Promise.all([f.run(later(1)),f.run(later(1)),f.run(later(1))]);assert.equal(f.provider.posts.length,2);assert.equal(f.provider.sessions.size,1);assert.equal((await f.op())?.payload.phase,"PAYABLE");});

test("abandoned RUNNING lease is reclaimed after a server restart with frozen parameters",async()=>{const f=await setup();f.provider.failCreate="before";await assert.rejects(f.start());const old=(await f.op())!;await f.repo.transaction([],tx=>tx.put("operations",{...old,state:"RUNNING",leaseUntil:later(1).toISOString(),leaseToken:"dead-process"}));const restarted=new BookingService(f.repo,f.geo,f.provider,key,"v1",{},true);await restarted.recoverCheckouts(later(.5));assert.equal(f.provider.posts.length,1);await restarted.recoverCheckouts(later(2));assert.equal(f.provider.posts.length,2);assert.deepEqual(f.provider.posts[0],f.provider.posts[1]);});

test("deployment interruption after remote create but before binding discovers the original session",async()=>{const f=await setup();f.provider.failCreate="after";await assert.rejects(f.start());const old=(await f.op())!;await f.repo.transaction([],tx=>tx.put("operations",{...old,state:"RUNNING",leaseUntil:null,leaseToken:"lost-process"}));await new BookingService(f.repo,f.geo,f.provider,key,"v1",{},true).recoverCheckouts(later(1));assert.equal(f.provider.posts.length,1);assert.ok((await f.op())?.payload.sessionId);});

test("restart after preparation but before any processing claim expires unpaid without a provider POST",async()=>{const f=await setup(),transaction=f.repo.transaction.bind(f.repo);let prepared=false;
 f.repo.transaction=async(locks,fn)=>{if(prepared)throw Error("Process stopped before provider dispatch");return transaction(locks,async tx=>{const result=await fn(tx);prepared=Boolean(await tx.get("operations","checkout-create:"+f.checkout.requestId));return result;});};
 await assert.rejects(f.start(),/stopped before provider dispatch/);f.repo.transaction=transaction;
 assert.equal((await f.op())?.attempts,0);await f.run(later(16));assert.equal((await f.op())?.payload.phase,"UNPAID");assert.equal((await f.op())?.payload.providerStatus,"not_started");assert.equal(f.provider.posts.length,0);assert.equal((await f.allocation()).status,"RELEASED");
});

test("customer resumes an existing valid session instead of creating a second payable session",async()=>{const f=await setup(),first=await f.start(),resumed=await f.start(later(3));assert.equal(resumed.id,first.id);assert.equal(resumed.checkoutUrl,first.checkoutUrl);assert.equal(f.provider.posts.length,1);assert.equal((await f.allocation()).expiresAt,later(51).toISOString());});

test("authoritatively unpaid expired booking permits one retry appointment",async()=>{const f=await setup();await f.start();await f.run(later(16));assert.equal((await f.receipt(later(16))).paymentResolution,"UNPAID");await f.booking.prepareQuoteRetry(f.checkout.requestId,null,later(16));const retry=await f.booking.checkout(f.selection,f.capability,"retry",later(16),"synthetic-browser-capability-binding",undefined,undefined,undefined,f.checkout.requestId,f.checkout.confirmationToken);assert.notEqual(retry.requestId,f.checkout.requestId);const repeated=await f.booking.checkout(f.selection,f.capability,"retry",later(16),"synthetic-browser-capability-binding",undefined,undefined,undefined,f.checkout.requestId,f.checkout.confirmationToken);assert.equal(repeated.requestId,retry.requestId);});

test("uncertain payment rejects new attempts and protects shared capacity",async()=>{const f=await setup();await f.start();f.provider.unavailable=true;await f.run(later(16));await f.booking.reconcile(later(16));await assert.rejects(f.booking.prepareQuoteRetry(f.checkout.requestId,null,later(16)),/being reconciled/);await assert.rejects(compete(f,later(16)),/capacity/);assert.equal((await f.allocation()).status,"HELD");assert.equal((await f.receipt(later(16))).paymentResolution,"VERIFYING");});

test("payment immediately before expiry confirms despite a delayed webhook",async()=>{const f=await setup(),s=await f.start(),event=f.provider.pay(s.id,later(14.999));await f.booking.acceptVerifiedPayment(event,later(25));assert.equal((await f.receipt(later(25))).paymentResolution,"CONFIRMED");await f.run(later(30));assert.equal((await f.allocation()).status,"CONFIRMED");assert.equal(f.provider.refunds.size,0);});

test("explicit expiration racing an on-time successful payment accepts the authoritative paid outcome",async()=>{const f=await setup(),s=await f.start();f.provider.onExpire=()=>{f.provider.pay(s.id,later(14.999));};await f.run(later(16));assert.equal((await f.receipt(later(16))).paymentResolution,"CONFIRMED");assert.equal((await f.allocation()).status,"CONFIRMED");});

test("expired unpaid checkout closes at Stripe before capacity is released",async()=>{const f=await setup(),s=await f.start();await f.run(later(15));assert.equal(f.provider.states.get(s.id)?.status,"expired");assert.equal((await f.allocation()).status,"RELEASED");assert.equal((await f.op())?.payload.phase,"UNPAID");await compete(f,later(16));});

test("failed explicit expiration leaves a payable session protected",async()=>{const f=await setup();await f.start();f.provider.failExpire=true;await f.run(later(16));await f.booking.reconcile(later(16));assert.equal((await f.allocation()).status,"HELD");await assert.rejects(compete(f,later(16)),/capacity/);await assert.rejects(f.start(later(16)),/checking/);});

test("a fresh open-state observation can retry closure after a cached expiration failure",async()=>{const f=await setup(),s=await f.start();f.provider.failExpire=true;await f.run(later(16));f.provider.failExpire=false;await f.run(later(18));assert.equal(f.provider.expirationKeys.length,2);assert.notEqual(f.provider.expirationKeys[0],f.provider.expirationKeys[1]);assert.equal(f.provider.states.get(s.id)?.status,"expired");assert.equal((await f.allocation()).status,"RELEASED");assert.equal(f.provider.posts.length,1);});

test("complete but unresolved payment does not release capacity",async()=>{const f=await setup(),s=await f.start();f.provider.states.set(s.id,{status:"complete",paid:false,paymentPending:true});await f.run(later(16));assert.equal((await f.allocation()).status,"HELD");assert.equal((await f.op())?.payload.phase,"VERIFYING");await assert.rejects(compete(f,later(16)),/capacity/);});

test("a nonterminal provider outcome escalates at the protection bound even when provider reads succeed",async()=>{const f=await setup(),s=await f.start();f.provider.states.set(s.id,{status:"expired",paid:false,paymentPending:true});await f.run(later(16));assert.equal((await f.allocation()).status,"HELD");await f.run(later(52));assert.equal((await f.op())?.state,"FAILED");assert.equal((await f.receipt(later(52))).paymentResolution,"REVIEW");await compete(f,later(52));await assert.rejects(f.start(later(52)),/checking/);});

test("duplicate and out-of-order success events cannot replace or revoke a confirmed booking",async()=>{const f=await setup(),s=await f.start(),p=f.provider.pay(s.id,later(1));await f.booking.acceptVerifiedPayment(p,later(1));await f.booking.acceptVerifiedPayment(p,later(20));await f.booking.acceptVerifiedPayment({...p,eventId:"evt_later_delivery"},later(30));await f.run(later(35));assert.equal((await f.receipt(later(35))).status,"CONFIRMED");assert.equal((await f.allocation()).status,"CONFIRMED");assert.equal((await f.repo.transaction([],tx=>tx.find("refunds",{}))).length,0);});

test("successful payment without a valid allocation enters durable refund recovery",async()=>{const f=await setup(),s=await f.start();const a=await f.allocation();await f.repo.transaction([],tx=>tx.put("allocations",{...a,status:"RELEASED",expiresAt:null}));const p=f.provider.pay(s.id,later(1));await f.booking.acceptVerifiedPayment(p,later(2));assert.equal((await f.receipt(later(2))).refundState,"PENDING");await f.run(later(2));assert.equal((await f.receipt(later(2))).refundState,"REFUNDED");});

for(const failure of ["before","after"] as const)test("refund interruption "+failure+" remote creation recovers with one refund identity",async()=>{const f=await setup(),r=await requiredRefund(f);f.provider.failRefund=failure;await f.run(later(16));assert.notEqual((await f.repo.transaction([],tx=>tx.get("refunds",r.id)))?.state,"REFUNDED");await f.run(later(18));assert.equal((await f.repo.transaction([],tx=>tx.get("refunds",r.id)))?.state,"REFUNDED");assert.equal(f.provider.refunds.size,1);assert.ok(f.provider.refundKeys.every(k=>k===f.provider.refundKeys[0]));});

test("duplicate refund attempts across workers create one refund",async()=>{const f=await setup();await requiredRefund(f);await Promise.all([f.run(later(16)),f.run(later(16))]);await f.run(later(18));assert.equal(f.provider.refunds.size,1);assert.equal((await f.receipt(later(18))).refundState,"REFUNDED");});

test("requires_action refund remains pending until authoritative success",async()=>{const f=await setup(),r=await requiredRefund(f);f.provider.refundState="requires_action";await f.run(later(16));assert.equal((await f.repo.transaction([],tx=>tx.get("refunds",r.id)))?.state,"PROCESSING");assert.equal((await f.receipt(later(16))).refundState,"PENDING");for(const row of f.provider.refunds.values())row.status="succeeded";await f.run(later(18));assert.equal((await f.receipt(later(18))).refundState,"REFUNDED");});

test("worker downtime: provider automatic expiration and later reconciliation release unpaid capacity",async()=>{const f=await setup(),s=await f.start();await f.run(later(46));assert.equal(f.provider.states.get(s.id)?.status,"expired");assert.equal((await f.allocation()).status,"RELEASED");assert.equal((await f.receipt(later(46))).paymentResolution,"UNPAID");});

test("bounded provider outage escalates, cannot lock capacity permanently, and never permits another payment",async()=>{const f=await setup();await f.start();f.provider.unavailable=true;await f.run(later(52));assert.equal((await f.op())?.state,"FAILED");assert.equal((await f.receipt(later(52))).paymentResolution,"REVIEW");await compete(f,later(51));await assert.rejects(f.start(later(51)),/checking/);assert.equal(f.provider.posts.length,1);});

test("late payment after bounded protection rechecks competing capacity and refunds instead of overbooking",async()=>{const f=await setup(),s=await f.start(),p=f.provider.pay(s.id,later(14));await compete(f,later(51));await f.booking.acceptVerifiedPayment(p,later(52));assert.equal((await f.receipt(later(52))).refundState,"PENDING");assert.equal((await f.allocation()).status,"RELEASED");});

test("late on-time payment after bounded protection can confirm only if capacity remains available",async()=>{const f=await setup(),s=await f.start(),p=f.provider.pay(s.id,later(14));await f.booking.acceptVerifiedPayment(p,later(52));assert.equal((await f.receipt(later(52))).paymentResolution,"CONFIRMED");assert.equal((await f.allocation()).status,"CONFIRMED");});

test("confirmation refresh is read-only and does not create sessions or payments",async()=>{const f=await setup();await f.start();for(let n=0;n<8;n++)assert.equal((await f.receipt(later(2))).paymentResolution,"PAYABLE");assert.equal(f.provider.posts.length,1);assert.equal(f.provider.verified.size,0);assert.equal((await f.repo.transaction([],tx=>tx.find("requests",{}))).length,1);});

test("business closure during payment requires a refund and cannot confirm",async()=>{const f=await setup(),s=await f.start(),p=f.provider.pay(s.id,later(1));await f.repo.transaction([],async tx=>{const b=(await tx.get("businesses",f.business.id))!;await tx.put("businesses",{...b,status:"SUSPENDED"});});await f.booking.acceptVerifiedPayment(p,later(2));assert.equal((await f.receipt(later(2))).status,"REFUND_REQUIRED");await f.run(later(3));assert.equal((await f.receipt(later(3))).refundState,"REFUNDED");});

test("existing confirmed appointment is protected against expiration and all later retries",async()=>{const f=await setup(),s=await f.start();f.provider.pay(s.id,later(1));await f.run(later(1));await f.booking.reconcile(later(100));await f.run(later(100));await assert.rejects(compete(f,later(100)),/capacity/);assert.equal((await f.allocation()).status,"CONFIRMED");assert.equal(f.provider.posts.length,1);});

test("uncertain creation older than Stripe retention never replays a POST with a potentially pruned key",async()=>{const f=await setup();f.provider.failCreate="after";await assert.rejects(f.start());f.provider.failFind=true;await f.run(later(24*60+1));assert.equal(f.provider.posts.length,1);assert.equal((await f.op())?.state,"FAILED");assert.equal((await f.receipt(later(24*60+1))).paymentResolution,"REVIEW");});

for(const paid of [false,true])test("administrator reconciliation preserves creation history and recovers an original "+(paid?"paid":"unpaid")+" session",async()=>{const f=await setup();f.provider.failCreate="after";await assert.rejects(f.start());const s=[...f.provider.sessions.values()][0]!;if(paid)f.provider.pay(s.id,later(14));f.provider.failFind=true;await f.run(later(52));const old=(await f.op())!;assert.equal(old.state,"FAILED");f.provider.failFind=false;await retryOperational(f.repo,f.owner.token,["owner@example.test"],old.id,"operation","Provider restored; reconcile the original session",later(54));assert.equal((await f.op())?.attempts,old.attempts);await f.run(later(54));assert.equal(f.provider.posts.length,1);assert.equal((await f.op())?.state,"DONE");assert.equal((await f.receipt(later(54))).paymentResolution,paid?"CONFIRMED":"UNPAID");});

test("production financial worker runs recovery without a browser or Checkout enabled",async()=>{const f=await setup();f.provider.failCreate="after";await assert.rejects(f.start());const env={JOBFRAY_WORKER_MODE:"financial",JOBFRAY_DATABASE_ENABLED:"1",JOBFRAY_RELEASE_DB_VERIFIED:"1",JOBFRAY_PRODUCTION_PROVIDERS:"1",JOBFRAY_PROVIDER_OPERATIONS_ENABLED:"1",JOBFRAY_RELEASE_PROVIDERS_VERIFIED:"1",JOBFRAY_REFUND_PROCESSING_ENABLED:"1",JOBFRAY_CHECKOUT_ENABLED:"0"};await financialWorker(f.repo,f.operations,f.booking,{send:async()=>{}},env,later(1));assert.equal((await f.op())?.payload.phase,"PAYABLE");assert.equal(f.provider.posts.length,1);});

test("lost refund response remains recoverable after 24 hours without replaying a pruned idempotency key",async()=>{const f=await setup(),r=await requiredRefund(f);f.provider.failRefund="after";await f.run(later(16));assert.equal(f.provider.refundKeys.length,1);await f.run(later(24*60+17));assert.equal((await f.repo.transaction([],tx=>tx.get("refunds",r.id)))?.state,"REFUNDED");assert.equal(f.provider.refundKeys.length,1);assert.equal(f.provider.refunds.size,1);const receipt=await f.receipt(later(24*60+17));assert.ok("canChooseAppointment" in receipt&&receipt.canChooseAppointment);});

test("an interrupted refund worker is reclaimed only after its processing lease expires",async()=>{const f=await setup(),r=await requiredRefund(f);f.provider.failRefund="before";await f.run(later(16));const id="refund-operation:"+r.id;await f.repo.transaction([],async tx=>{const op=(await tx.get("operations",id))!;await tx.put("operations",{...op,state:"RUNNING",leaseUntil:later(17).toISOString(),leaseToken:"dead-refund-worker"});});await f.run(later(16.5));assert.equal(f.provider.refundKeys.length,1);await f.run(later(18));assert.equal(f.provider.refundKeys.length,2);assert.equal(f.provider.refundKeys[0],f.provider.refundKeys[1]);assert.equal((await f.repo.transaction([],tx=>tx.get("refunds",r.id)))?.state,"REFUNDED");});

test("legacy unleased creation is discovered without reconstructing or replaying its unknown POST",async()=>{const f=await setup();const input:CheckoutInput={requestId:f.checkout.requestId,amountCents:300,currency:"USD",idempotencyKey:"jf-fee:"+f.checkout.requestId,providerExpiresAt:Math.floor(now.getTime()/1000)+3600};await f.provider.create(input);await f.repo.transaction([],tx=>tx.put("operations",{id:"checkout-create:"+f.checkout.requestId,businessId:f.business.id,kind:"CHECKOUT_CREATE",state:"RUNNING",attempts:1,availableAt:now.toISOString(),leaseUntil:null,payload:{requestId:f.checkout.requestId,amountCents:300,startedAt:now.toISOString()}}));await f.booking.recoverCheckouts(later(1));assert.equal(f.provider.posts.length,1);assert.equal((await f.op())?.payload.legacy,true);assert.equal((await f.op())?.payload.phase,"PAYABLE");assert.equal((await f.allocation()).expiresAt,later(65).toISOString());});

test("a reclaimed creation and a stale in-flight response share one immutable provider identity",async()=>{const f=await setup();let enter!:()=>void,release!:()=>void;const entered=new Promise<void>(r=>enter=r),barrier=new Promise<void>(r=>release=r);f.provider.beforeCreate=async()=>{enter();await barrier;};const first=f.start();const firstResult=assert.rejects(first,/checking/);await entered;f.provider.beforeCreate=undefined;await f.run(later(4));release();await firstResult;assert.equal(f.provider.sessions.size,1);assert.equal(f.provider.posts.length,2);assert.deepEqual(f.provider.posts[0],f.provider.posts[1]);assert.equal((await f.op())?.payload.phase,"PAYABLE");});

test("repeated valid session resumes do not exhaust the provider failure budget",async()=>{const f=await setup(),s=await f.start();for(let n=0;n<45;n++)assert.equal((await f.start(later(2))).id,s.id);assert.equal((await f.op())?.state,"PENDING");assert.equal((await f.op())?.payload.failures,0);assert.equal(f.provider.posts.length,1);});

test("a creation that never reached Stripe becomes safely unpaid after bounded discovery",async()=>{const f=await setup();f.provider.failCreate="before";await assert.rejects(f.start());await f.run(later(16));assert.equal((await f.op())?.payload.phase,"VERIFYING");await f.run(later(52));assert.equal((await f.op())?.payload.phase,"UNPAID");assert.equal((await f.allocation()).status,"RELEASED");assert.equal(f.provider.posts.length,1);assert.equal((await f.receipt(later(52))).paymentResolution,"UNPAID");});

for(const paid of [false,true])test("account closure preserves unresolved payment protection and resolves "+(paid?"paid":"unpaid")+" Checkout",async()=>{const f=await setup(),s=await f.start();if(paid)f.provider.pay(s.id,later(1));await deleteAccount(f.repo,f.owner.token,f.business.id,"Synthetic secure password 42!","DELETE",later(2));assert.equal((await f.allocation()).status,"HELD");await f.run(later(3));assert.equal((await f.allocation()).status,"RELEASED");const receipt=await f.receipt(later(3));if(paid){assert.equal(receipt.refundState,"REFUNDED");assert.ok("canChooseAppointment" in receipt&&receipt.canChooseAppointment);}else assert.equal(receipt.paymentResolution,"UNPAID");assert.equal((await f.repo.transaction([],tx=>tx.get("accounts",f.business.ownerId)))?.deletedAt,later(2).toISOString());});
