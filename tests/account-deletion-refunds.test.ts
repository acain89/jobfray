import {pinFixtureAdministrator} from "./administrator-fixture";
import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {MemoryRepository} from "../lib/core/repository";
import {lifecycleFixture,password,now,input} from "./customer-lifecycle-fixtures";
import {PaymentOperations} from "../lib/core/payment-operations";
import {RefundFixtureAdapter,attachFinancialFixture} from "./financial-provider-fixture";
import {bookingAcceptance} from "../lib/policies/booking-consent";
import {deleteAccount} from "../lib/core/account-deletion";
import {Appointments,appointmentRecord,appointmentTiming,cancelOnAccountClosure,reconcileClosureRefunds} from "../lib/core/appointments";
import {archiveJob} from "../lib/core/worker-dashboard";
import {refundAuthorized} from "../lib/core/refund-authorization";
import {register,consumeAccountToken,login} from "../lib/core/security";
import {operationalIssues,retryOperational} from "../lib/core/operational-admin";

async function fixture(){
 const f=await lifecycleFixture(new MemoryRepository());
 const r=await f.service.checkout({...input(f),contact:{...input(f).contact,email:"customer@example.test"}},f.capability,randomUUID(),now,"synthetic-browser-capability-binding");
 const intent=await f.service.intent(r.requestId,r.confirmationToken,now,bookingAcceptance()),event=f.payments.event(intent);
 await f.service.paymentEvent(event.payload,event.signature,now);
 const request=(await f.repo.transaction([],tx=>tx.get("requests",r.requestId)))!;
 return {...f,r,request,appointments:new Appointments(f.repo,f.geo)};
}
async function records(f:Awaited<ReturnType<typeof fixture>>){return f.repo.transaction([],async tx=>({request:await tx.get("requests",f.request.id),appointment:await appointmentRecord(tx,f.request),events:await tx.find("events",{}),snapshots:await tx.find("snapshots",{}),refunds:await tx.find("refunds",{}),allocations:await tx.find("allocations",{}),outbox:await tx.find("outbox",{})}));}
async function close(f:Awaited<ReturnType<typeof fixture>>,at:Date){return deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",at);}
async function admin(f:Awaited<ReturnType<typeof fixture>>){const email="support@example.test";await register(f.repo,{email,password},now);const body=await f.repo.transaction([],async tx=>(await tx.find("outbox",{kind:"VERIFY_EMAIL",destination:email}))[0]!.body);await consumeAccountToken(f.repo,body,"VERIFY_EMAIL",null,now);const signed=await login(f.repo,email,password,now);await pinFixtureAdministrator(f.repo,signed.token,now);return {...signed,email};}

for(const [label,offset,expected]of [["one millisecond before start",-1,"FUTURE"],["exactly at start",0,"IN_PROGRESS"],["after start",1,"IN_PROGRESS"]]as const)test("closure boundary: "+label,async()=>{
 const f=await fixture(),at=new Date(Date.parse(f.request.start!)+offset),before=await records(f);assert.equal(appointmentTiming(before.appointment,at),expected);await close(f,at);const after=await records(f);
 if(expected==="FUTURE"){assert.equal(after.appointment.state,"WORKER_CANCELLED");assert.equal(after.refunds.length,1);assert.ok(after.allocations.every(a=>a.status==="RELEASED"));assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,after.refunds[0]!,[])),true);}else{assert.deepEqual(after,before);assert.equal((await f.repo.transaction([],tx=>tx.get("operations","closure-resolution:"+f.request.id)))?.state,"FAILED");}
});
for(const offset of [-1,0,1])test("closure end boundary "+offset+"ms preserves actual history",async()=>{const f=await fixture(),at=new Date(Date.parse(f.request.end!)+offset),before=await records(f);await close(f,at);assert.deepEqual(await records(f),before);assert.equal(await f.repo.transaction([],tx=>tx.count("operations",{kind:"CLOSURE_APPOINTMENT_REVIEW"})),offset<0?1:0);});

test("two historical confirmed $3 appointments reproduce production defect without either refund",async()=>{
 const f=await fixture();const second={...f.request,confirmationHash:createHash("sha256").update(randomUUID()).digest("hex"),id:randomUUID(),reference:"synthetic-second",idempotencyKey:"historical-second",settledPaymentId:"synthetic-historical-payment"};
 await f.repo.transaction([],async tx=>{await tx.put("requests",second);const e=(await tx.find("events",{requestId:f.request.id}))[0]!;await tx.put("events",{...e,id:randomUUID(),requestId:second.id,providerId:second.settledPaymentId!});});
 const at=new Date(Date.parse(f.request.end!)+3*86400000),before=await f.repo.transaction([],async tx=>({requests:await tx.find("requests",{}),events:await tx.find("events",{}),snapshots:await tx.find("snapshots",{})}));
 await close(f,at);assert.equal(await f.repo.transaction([],tx=>tx.count("refunds",{})),0);assert.deepEqual(await f.repo.transaction([],async tx=>({requests:await tx.find("requests",{}),events:await tx.find("events",{}),snapshots:await tx.find("snapshots",{})})),before);
});

test("500 historical confirmed appointments produce zero automatic refunds",async()=>{
 const f=await fixture();await f.repo.transaction([],async tx=>{for(let n=1;n<500;n++)await tx.put("requests",{...f.request,confirmationHash:createHash("sha256").update(randomUUID()).digest("hex"),id:"historical-"+String(n).padStart(4,"0"),reference:"historical-"+n,idempotencyKey:"historical-"+n,settledPaymentId:"historical-payment-"+n});});
 const before=await f.repo.transaction([],tx=>tx.find("requests",{}));await close(f,new Date(Date.parse(f.request.end!)+3*86400000));
 assert.equal(before.length,500);assert.deepEqual(await f.repo.transaction([],tx=>tx.find("requests",{})),before);assert.equal(await f.repo.transaction([],tx=>tx.count("refunds",{})),0);assert.equal(await f.repo.transaction([],tx=>tx.count("operations",{kind:"ACCOUNT_CLOSURE_REFUND"})),0);
});

test("completed appointments remain completed and do not refund on closure",async()=>{const f=await fixture(),at=new Date(Date.parse(f.request.end!)+1);await f.appointments.worker(f.owner.token,f.business.id,f.request.id,"complete",{version:0},at);const before=await records(f);await close(f,at);assert.deepEqual(await records(f),before);});

test("mixed future and historical appointments cancel only the future job",async()=>{const f=await fixture();await f.repo.transaction([],tx=>tx.put("requests",{...f.request,confirmationHash:createHash("sha256").update(randomUUID()).digest("hex"),id:"historical",idempotencyKey:"historical",reference:"historical",start:new Date(now.getTime()-7200000).toISOString(),end:new Date(now.getTime()-3600000).toISOString()}));await close(f,now);const rs=await f.repo.transaction([],tx=>tx.find("refunds",{}));assert.equal(rs.length,1);assert.equal(rs[0]!.requestId,f.request.id);assert.equal((await f.repo.transaction([],tx=>tx.get("requests","historical")))?.status,"CONFIRMED");});

test("pending no-show claim survives account deletion and is independently approved by live administrator",async()=>{const f=await fixture(),a=await admin(f),at=new Date(Date.parse(f.request.end!)+1);await f.appointments.customer(f.r.confirmationToken,f.request.id,"no-show",{evidence:"Synthetic independent arrival review required"},at);const before=await records(f);await close(f,at);assert.deepEqual(await records(f),before);assert.equal((await f.repo.transaction([],tx=>tx.get("operations","no-show:"+f.request.id)))?.state,"PENDING");await assert.rejects(retryOperational(f.repo,a.token,[a.email],"closure-resolution:"+f.request.id,"attention","Cannot bypass pending no-show review",at),/pending no-show/);await f.appointments.review(a.token,[a.email],f.request.id,{approved:true,evidence:"Independent support verified worker absence"},at);const refunds=await f.repo.transaction([],tx=>tx.find("refunds",{}));assert.equal(refunds.length,1);assert.equal(refunds[0]!.reason,"WORKER_NO_SHOW");assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,refunds[0]!,[a.email])),true);assert.equal((await f.repo.transaction([],tx=>tx.get("operations","closure-resolution:"+f.request.id)))?.state,"DONE");});

test("in-progress receipt remains usable and support can resolve closure without worker login",async()=>{const f=await fixture(),a=await admin(f),at=new Date(Date.parse(f.request.start!)+1);await close(f,at);assert.equal((await f.service.confirmation(f.r.confirmationToken)).appointment?.state,"CONFIRMED");const issues=await operationalIssues(f.repo,a.token,[a.email],at);assert.ok(issues.items.some(i=>i.kind==="CLOSURE_APPOINTMENT_REVIEW"));await retryOperational(f.repo,a.token,[a.email],"closure-resolution:"+f.request.id,"attention","Customer independently confirmed service was delivered",at);assert.equal((await records(f)).appointment.state,"CONFIRMED");assert.equal((await records(f)).refunds.length,0);});

for(const offset of [0,1,3600001])test("worker cancellation cannot refund started job: offset "+offset,async()=>{const f=await fixture(),before=await records(f),at=new Date(Date.parse(f.request.start!)+offset);await assert.rejects(f.appointments.worker(f.owner.token,f.business.id,f.request.id,"cancel",{version:0},at),/support resolution/);assert.deepEqual(await records(f),before);});

test("history deletion archives without cancelling, refunding or completing a past appointment",async()=>{const f=await fixture(),before=await records(f),at=new Date(Date.parse(f.request.end!)+1);await archiveJob(f.repo,f.owner.token,f.business.id,f.request.id,0,at);assert.deepEqual(await records(f),before);assert.ok(await f.repo.transaction([],tx=>tx.get("operations","job-archive:"+f.request.id)));});

test("server clock advancing past start prevents stale account-closure cancellation",async()=>{const f=await fixture(),before=await records(f);await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now,()=>new Date(f.request.start!));assert.deepEqual(await records(f),before);});

test("server clock advancing past start prevents stale worker cancellation",async()=>{const f=await fixture();await assert.rejects(new Appointments(f.repo,f.geo,()=>new Date(f.request.start!)).worker(f.owner.token,f.business.id,f.request.id,"cancel",{version:0},now),/support resolution/);assert.equal((await records(f)).refunds.length,0);});

test("duplicate closure and concurrent deferred refund processing cannot issue duplicate refunds",async()=>{const f=await fixture();await Promise.allSettled([close(f,now),close(f,now),reconcileClosureRefunds(f.repo,now)]);await close(f,now);await Promise.all([reconcileClosureRefunds(f.repo,now),reconcileClosureRefunds(f.repo,now)]);assert.equal((await records(f)).refunds.length,1);assert.equal((await records(f)).appointment.history.filter(e=>e.action==="WORKER_CANCELLED").length,1);});

test("previously refunded appointment stays refunded without another refund",async()=>{const f=await fixture();await f.appointments.worker(f.owner.token,f.business.id,f.request.id,"cancel",{version:0},now);await f.repo.transaction([],async tx=>{const r=(await tx.find("refunds",{}))[0]!;await tx.put("refunds",{...r,state:"REFUNDED",resolvedAt:now.toISOString()});const req=(await tx.get("requests",f.request.id))!;await tx.put("requests",{...req,payment:"REFUNDED"});});const before=await records(f);await close(f,now);assert.deepEqual(await records(f),before);});

test("delayed deferred cancellation remains authorized using original cancellation facts, not execution date",async()=>{const f=await fixture();await f.repo.transaction([],async tx=>{const {settledPaymentId: _settledPaymentId,...original}=f.request;void _settledPaymentId;const r={...original,confirmationHash:createHash("sha256").update(randomUUID()).digest("hex"),id:"deferred",idempotencyKey:"deferred",reference:"deferred"};await tx.put("requests",r);await cancelOnAccountClosure(tx,r,f.business.ownerId,now);});assert.equal((await f.repo.transaction([],tx=>tx.get("operations","closure-refund:deferred")))?.state,"PENDING");await close(f,now);await f.repo.transaction([],async tx=>{const e=(await tx.find("events",{requestId:f.request.id}))[0]!;await tx.put("events",{...e,id:randomUUID(),requestId:"deferred",providerId:"synthetic-deferred"});});await Promise.all([reconcileClosureRefunds(f.repo,new Date(Date.parse(f.request.end!)+3*86400000)),reconcileClosureRefunds(f.repo,new Date(Date.parse(f.request.end!)+3*86400000))]);const rows=await f.repo.transaction([],tx=>tx.find("refunds",{requestId:"deferred"}));assert.equal(rows.length,1);assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,rows[0]!,[])),true);});

for(const cents of [200,300,400,500])test("historical recorded booking fee "+cents+" remains untouched",async()=>{const f=await fixture();await f.repo.transaction([],async tx=>{const r={...f.request,confirmationHash:createHash("sha256").update(randomUUID()).digest("hex"),id:"historical-fee",reference:"historical-fee",idempotencyKey:"historical-fee",settledPaymentId:"synthetic-historical-fee"};await tx.put("requests",r);const e=(await tx.find("events",{requestId:f.request.id}))[0]!;await tx.put("events",{...e,id:randomUUID(),requestId:r.id,providerId:r.settledPaymentId,amountCents:cents});});const before=await records(f);await close(f,new Date(Date.parse(f.request.end!)+86400000));assert.deepEqual(await records(f),before);});

test("account deletion concurrent with two refund workers preserves one provider mutation and original authority",{timeout:30000},async()=>{
 const f=await fixture();await f.appointments.worker(f.owner.token,f.business.id,f.request.id,"cancel",{version:0},now);
 let entered!:()=>void,release!:()=>void,creates=0;
 const started=new Promise<void>(r=>{entered=r;}),gate=new Promise<void>(r=>{release=r;});
 const adapter=attachFinancialFixture(new RefundFixtureAdapter({refund:async(paymentId,_key,amount)=>{creates++;entered();await gate;return {id:"re_concurrent_closure",paymentId,amountCents:amount!,state:"pending"};},refundStatus:async()=>({id:"re_concurrent_closure",paymentId:f.request.settledPaymentId!,amountCents:300,state:"succeeded"})}),f.repo);
 const worker=new PaymentOperations(f.repo,adapter,f.service),running=worker.run(now);
 try{await started;await Promise.all([close(f,now),new PaymentOperations(f.repo,adapter,f.service).run(now)]);}finally{release();}
 await running;await worker.run(new Date(Date.parse(f.request.end!)+86400000));
 const rows=await f.repo.transaction([],tx=>tx.find("refunds",{requestId:f.request.id}));assert.equal(rows.length,1);assert.equal(creates,1);assert.equal(rows[0]!.state,"REFUNDED");assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,rows[0]!,[])),true);
});

test("new deferred jobs require immutable authorization-time eligibility, not a fabricated version",async()=>{const f=await fixture();await close(f,now);await f.repo.transaction([],async tx=>{await tx.put("operations",{id:"invalid-deferred",businessId:f.business.id,kind:"ACCOUNT_CLOSURE_REFUND",state:"PENDING",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{requestId:f.request.id,actor:f.business.ownerId,version:2,cancellationVersion:999}});});const before=await records(f);await reconcileClosureRefunds(f.repo,new Date(Date.parse(f.request.end!)+86400000));assert.deepEqual(await records(f),before);const job=await f.repo.transaction([],tx=>tx.get("operations","invalid-deferred"));assert.equal(job?.state,"FAILED");assert.equal(job?.payload.failure,"CANCELLATION_TIMING_REVIEW_REQUIRED");});
