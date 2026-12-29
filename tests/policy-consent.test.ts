import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {MemoryRepository} from "../lib/core/repository";
import {modernAppointmentFixture} from "./appointment-fixtures";
import {input,now} from "./provider-fixtures";
import {bookingAcceptance,BOOKING_POLICIES,BOOKING_CONSENT_TEXT} from "../lib/policies/booking-consent";
import {requirePolicyAcceptance,validatePolicyEvidence} from "../lib/core/policy-consent";
import {PolicyConsent} from "../components/core/PolicyConsent";
import {BookingService} from "../lib/core/booking";
import type {PaymentIntent} from "../lib/core/providers";
import type {RequestRecord} from "../lib/core/model";
import CurrentTerms from "../app/terms/page";
import ArchivedTerms from "../app/terms/versions/2026-11-28/page";
import VersionedTerms from "../app/terms/versions/2026-12-28/page";
import PreviousTerms from "../app/terms/versions/2026-12-09/page";
import {phone} from "../lib/core/validation";
import {PaymentOperations} from "../lib/core/payment-operations";
import {StripeAdapter} from "../lib/integrations/stripe";

async function fixture(){const f=await modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:5000});const booking=await f.service.checkout(input(f),f.capability,"policy-consent",now,"synthetic-browser-capability-binding");return {...f,booking};}

test("common US phone formats normalize server-side while valid international numbers remain supported",()=>{
 for(const value of ["2345678900","12345678900","234-567-8900","1-234-567-8900","(234) 567-8900","+1 (234) 567-8900"])assert.equal(phone(value),"+12345678900");
 assert.equal(phone("+44 20 7946 0018"),"+442079460018");
 for(const value of ["","234567890","123456789000","000-000-0000","+1 (234) 000-8900","phone","2345678900 ext 2",null])assert.throws(()=>phone(value),{message:"Enter a valid phone number."});
});

test("verified payment just before the 900-second boundary confirms; boundary and late payments retain recovery",async()=>{
 for(const elapsed of [899999,900000,900001]){
  const f=await fixture(),intent=await f.service.intent(f.booking.requestId,f.booking.confirmationToken,now,bookingAcceptance()),event=f.payments.event(intent),at=new Date(now.getTime()+elapsed);
  await f.service.paymentEvent(event.payload,event.signature,at);
  await f.service.paymentEvent(event.payload,event.signature,at);
  const row=(await f.repo.transaction([],tx=>tx.get("requests",f.booking.requestId)))!,allocations=await f.repo.transaction([],tx=>tx.find("allocations",{requestId:row.id})),refunds=await f.repo.transaction([],tx=>tx.find("refunds",{requestId:row.id}));
  assert.equal(Date.parse(row.expiresAt)-Date.parse(row.createdAt),900000);
  assert.equal(row.status,elapsed<900000?"CONFIRMED":"REFUND_REQUIRED");
  assert.equal(allocations[0]!.status,elapsed<900000?"CONFIRMED":"RELEASED");
  assert.equal(refunds.length,elapsed<900000?0:1);
  if(refunds.length)assert.equal(refunds[0]!.reason,"HOLD_EXPIRED");
 }
});

test("unpaid 900-second holds release capacity and their sessions expire through existing reconciliation",async()=>{
 const f=await fixture(),intent=await f.service.intent(f.booking.requestId,f.booking.confirmationToken,now,bookingAcceptance());let expirations=0;
 const stripe=new StripeAdapter({key:"sk_test_synthetic_hold",account:"acct_synthetichold",live:false,origin:"https://jobfray.example.test",integrationId:"jobfray_holdabcdefgh",webhookSecrets:["whsec_synthetic_hold"]},async()=>{throw Error("Unexpected network call");});
 const expire=f.payments.expire.bind(f.payments);f.payments.expire=async id=>{expirations++;await expire(id);};
 stripe.status=async id=>f.payments.status(id);stripe.expire=async id=>f.payments.expire(id);
 const operations=new PaymentOperations(f.repo,stripe,f.service),held=(await f.repo.transaction([],tx=>tx.get("requests",f.booking.requestId)))!;
 await operations.track(intent.id,f.business.id,held.expiresAt,now);
 await operations.run(new Date(now.getTime()+899000),{processRefunds:false});assert.equal(expirations,0);
 const after=new Date(now.getTime()+960001);await operations.run(after,{processRefunds:false});await f.service.reconcile(after);
 assert.equal(expirations,1);assert.equal((await f.payments.status(intent.id)).status,"expired");
 assert.equal((await f.repo.transaction([],tx=>tx.get("requests",held.id)))!.status,"EXPIRED");
 assert.equal((await f.repo.transaction([],tx=>tx.find("allocations",{requestId:held.id})))[0]!.status,"RELEASED");
 assert.equal((await f.repo.transaction([],tx=>tx.find("refunds",{requestId:held.id}))).length,0);
});

test("consent is explicit, current-versioned, and cannot supply its own acceptance time",()=>{
 for(const value of [undefined,null,false,{}, {...bookingAcceptance(),accepted:false},{...bookingAcceptance(),accepted:"true"},{...bookingAcceptance(),terms:"superseded"},{...bookingAcceptance(),acceptedAt:now.toISOString()}])assert.throws(()=>requirePolicyAcceptance(value));
 assert.doesNotThrow(()=>requirePolicyAcceptance(bookingAcceptance()));
 const markup=renderToStaticMarkup(createElement(PolicyConsent,{checked:false,onChange:()=>{}}));
 assert.match(markup,/type="checkbox"/);assert.match(markup,/required/);assert.doesNotMatch(markup,/checked=""/);
 assert.equal((markup.match(/<a /g)??[]).length,2);assert.match(markup,/Cancellation &amp; Refund Policy/);assert.match(markup,/#cancellations-refunds/);
});

test("payment creation fails closed without consent and preserves original evidence on retries",async()=>{
 const f=await fixture();let calls=0;const original=f.payments.create.bind(f.payments);f.payments.create=async value=>{calls++;return original(value);};
 await assert.rejects(f.service.intent(f.booking.requestId,f.booking.confirmationToken,now),/Agree to/);assert.equal(calls,0);
 for(const value of [{...bookingAcceptance(),accepted:false},{...bookingAcceptance(),terms:"stale"}])await assert.rejects(f.service.intent(f.booking.requestId,f.booking.confirmationToken,now,value));
 assert.equal(calls,0);assert.equal((await f.repo.transaction([],tx=>tx.find("audits",{action:"BOOKING_POLICY_ACCEPTED"}))).length,0);
 const accepted=await f.service.acceptPolicy(f.booking.requestId,f.booking.confirmationToken,bookingAcceptance(),now);
 assert.equal(accepted.at,now.toISOString());assert.equal(accepted.policyAcceptance!.statement,BOOKING_CONSENT_TEXT);assert.equal(accepted.policyAcceptance!.paymentAttemptKey,"jf-fee:"+f.booking.requestId);
 for(const [key,value] of Object.entries(BOOKING_POLICIES))assert.equal(accepted.policyAcceptance![key as keyof typeof BOOKING_POLICIES],value);
 const later=new Date(now.getTime()+1000),again=await f.service.acceptPolicy(f.booking.requestId,f.booking.confirmationToken,bookingAcceptance(),later);assert.deepEqual(again,accepted);
 const [first,second]=await Promise.all([f.service.intent(f.booking.requestId,f.booking.confirmationToken,later),f.service.intent(f.booking.requestId,f.booking.confirmationToken,later)]);assert.equal(first.id,second.id);
 const evidence=await f.repo.transaction([],tx=>tx.find("audits",{requestId:f.booking.requestId}));assert.equal(evidence.filter(a=>a.action==="BOOKING_POLICY_ACCEPTED").length,1);const bindings=evidence.filter(a=>a.action==="BOOKING_POLICY_PAYMENT_BOUND");assert.equal(bindings.length,1);assert.equal(bindings[0]!.policyPayment!.acceptanceId,accepted.id);assert.equal(bindings[0]!.policyPayment!.sessionId,first.id);
 await assert.rejects(f.repo.transaction([],tx=>tx.put("audits",{...accepted,at:later.toISOString()})),/Immutable|acceptance/);
 await assert.rejects(f.repo.transaction([],tx=>tx.remove("audits",accepted.id)),/Historical/);
 assert.throws(()=>validatePolicyEvidence(accepted,{id:"another-booking",businessId:f.business.id},later));assert.throws(()=>validatePolicyEvidence(accepted,{id:f.booking.requestId,businessId:"another-business"},later));
});

test("consent cannot be recorded through another receipt, for an expired hold, or carried to a new booking",async()=>{
 const f=await fixture();await assert.rejects(f.service.acceptPolicy(f.booking.requestId,"wrong-receipt",bookingAcceptance(),now));
 await assert.rejects(f.service.acceptPolicy(f.booking.requestId,f.booking.confirmationToken,bookingAcceptance(),new Date(now.getTime()+16*60000)),/expired/);
 await f.service.acceptPolicy(f.booking.requestId,f.booking.confirmationToken,bookingAcceptance(),now);
 const other=await f.service.checkout({...input(f),startLocal:"2026-11-24T12:00",endLocal:"2026-11-24T13:00"},f.capability,"another-consent-booking",now,"synthetic-browser-capability-binding");
 await assert.rejects(f.service.intent(other.requestId,other.confirmationToken,now),/Agree to/);
});

test("actual booking API rejects absent, false, and stale consent before creating a hold",async(t)=>{
 t.mock.timers.enable({apis:["Date"],now});
 const f=await modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:5000});
 const {POST}=await import("../app/api/core/route"),{CSRF,REQUEST_BROWSER}=await import("../lib/core/http"),{AbuseProtection}=await import("../lib/core/abuse"),{SandboxBotVerifier}=await import("../lib/integrations/turnstile"),{BookingService}=await import("../lib/core/booking"),{MockNotificationTransport}=await import("../lib/core/providers"),{createRequestCapability}=await import("../lib/core/request-capability");
 const state=globalThis as typeof globalThis&{jobfrayRuntime?:Promise<import("../lib/core/runtime").Runtime>},previous=state.jobfrayRuntime,environment={...process.env},abuse=new AbuseProtection(f.repo,"synthetic-consent-abuse-key-".repeat(3),new SandboxBotVerifier()),identity=abuse.identity.issue(now),browser=abuse.identity.read(identity,now),capability=(await createRequestCapability(f.repo,f.business.id,browser,now)).capability;
 const booking=new BookingService(f.repo,f.geo,f.payments,"synthetic-confirmation-signing-key-123456789","v1",{},true,abuse),csrf="a".repeat(43),origin="https://jobfray.com";
 try{
  Object.assign(process.env,{JOBFRAY_SANDBOX:"0",JOBFRAY_PUBLIC_ORIGIN:origin,JOBFRAY_EDGE_SECRET:"synthetic-consent-edge-secret-".repeat(3),JOBFRAY_CHECKOUT_ENABLED:"1",JOBFRAY_PROVIDER_OPERATIONS_ENABLED:"1",JOBFRAY_RELEASE_PROVIDERS_VERIFIED:"1"});
  state.jobfrayRuntime=Promise.resolve({repo:f.repo,booking,abuse,geocoder:f.geo,payments:f.payments,notifications:new MockNotificationTransport(),sandbox:false});
  const selection=input(f);selection.contact.email="customer@example.test";const review=await booking.preview(selection,now);
  const post=(policyAcceptance:unknown)=>POST(new Request(origin+"/api/core",{method:"POST",headers:{host:"jobfray.com",origin,"content-type":"application/json","x-jf-edge-secret":process.env.JOBFRAY_EDGE_SECRET!,"x-jf-client-ip":"203.0.113.10",cookie:CSRF+"="+csrf+"; "+REQUEST_BROWSER+"="+identity,"x-csrf-token":csrf},body:JSON.stringify({op:"checkout",data:{selection,review,capability,confirmedPhone:selection.contact.phone,idempotencyKey:"consent-api",turnstileToken:"local-pass:"+crypto.randomUUID(),...(policyAcceptance===undefined?{}:{policyAcceptance})}})}));
  for(const value of [undefined,{...bookingAcceptance(),accepted:false}])assert.equal((await post(value)).status,400);
  assert.equal((await post({...bookingAcceptance(),terms:"stale"})).status,409);
  assert.equal((await f.repo.transaction([],tx=>tx.find("requests",{}))).length,0);
  assert.equal((await f.repo.transaction([],tx=>tx.find("allocations",{}))).length,0);
  // Reviewing details or waiting at consent cannot consume the 15-minute hold.
  t.mock.timers.tick(20*60000);
  const confirmedAt=new Date(now.getTime()+20*60000);
  const response=await post(bookingAcceptance());assert.equal(response.status,200,await response.clone().text());const result=await response.json();
  const held=(await f.repo.transaction([],tx=>tx.get("requests",result.requestId)))!;
  assert.equal(held.createdAt,confirmedAt.toISOString());
  assert.equal(Date.parse(held.expiresAt)-Date.parse(held.createdAt),900000);
  const allocation=(await f.repo.transaction([],tx=>tx.find("allocations",{requestId:held.id})))[0]!;
  assert.equal(allocation.expiresAt,held.expiresAt);
  t.mock.timers.tick(60000);
  const repeated=await post(bookingAcceptance());assert.equal(repeated.status,200);assert.equal((await repeated.json()).requestId,held.id);
  assert.equal((await f.repo.transaction([],tx=>tx.find("requests",{}))).length,1);
  assert.equal((await f.repo.transaction([],tx=>tx.find("allocations",{}))).length,1);
  assert.equal((await f.repo.transaction([],tx=>tx.get("requests",held.id)))!.expiresAt,held.expiresAt);
  const evidence=await f.repo.transaction([],tx=>tx.find("audits",{requestId:result.requestId,action:"BOOKING_POLICY_ACCEPTED"}));assert.equal(evidence.length,1);
  assert.equal((await f.repo.transaction([],tx=>tx.get("requests",result.requestId)))!.paymentIntentId,null);
  const intent=await booking.intent(result.requestId,result.confirmationToken,new Date());assert.ok(intent.id);
 }finally{if(previous)state.jobfrayRuntime=previous;else delete state.jobfrayRuntime;for(const key of Object.keys(process.env))if(!(key in environment))delete process.env[key];Object.assign(process.env,environment);}
});

test("revised policies match the immutable version, preserve refund rules, and retain the old text",()=>{
 const current=renderToStaticMarkup(createElement(CurrentTerms)),archived=renderToStaticMarkup(createElement(ArchivedTerms)),versioned=renderToStaticMarkup(createElement(VersionedTerms));
 assert.equal(current,versioned);assert.match(current,/Effective date: December 28, 2026/);assert.match(current,/Free quote requests require one to three photos\./);assert.doesNotMatch(current,/worker-provided testimonials|gallery images|optional photos/);
 assert.match(archived,/Effective date: November 28, 2026/);assert.match(archived,/Quote requests may include optional photos\./);assert.match(archived,/worker-provided testimonials/);
 for(const text of ["Customer cancellations are nonrefundable by default, subject to applicable law.","Worker cancellations and verified worker no-shows qualify for a booking-fee refund.","No-show claims require administrative verification.","Historical transactions retain their recorded fees and policy."])assert.ok(current.includes(text)&&archived.includes(text),text);
 assert.ok(readFileSync("lib/core/model.ts","utf8").includes('APPOINTMENT_DISCLOSURE_VERSION="jf-appointments-v1-2026-11-28"'));
});

test("interrupted Checkout binding retains consent and verified payment recovery binds its original evidence",async()=>{
 const f=await fixture(),booking=new BookingService(f.repo,f.geo,f.payments,"synthetic-confirmation-signing-key-123456789","v1",{},true),originalCreate=f.payments.create.bind(f.payments),originalTransaction=f.repo.transaction.bind(f.repo);let created:PaymentIntent|null=null,interrupt=true;
 f.payments.create=async value=>{created=await originalCreate(value);return created;};
 f.repo.transaction=async(locks,fn)=>originalTransaction(locks,async tx=>fn({...tx,put:async(table,row)=>{if(interrupt&&table==="requests"&&(row as RequestRecord).paymentIntentId){interrupt=false;throw new Error("Synthetic interruption after provider creation");}return tx.put(table,row);}}));
 await assert.rejects(booking.intent(f.booking.requestId,f.booking.confirmationToken,now,bookingAcceptance()),/checking your payment/);f.repo.transaction=originalTransaction;
 const intent=created as PaymentIntent|null;assert.ok(intent);
 const accepted=(await f.repo.transaction([],tx=>tx.find("audits",{requestId:f.booking.requestId,action:"BOOKING_POLICY_ACCEPTED"})))[0]!;
 assert.equal((await f.repo.transaction([],tx=>tx.get("requests",f.booking.requestId)))!.paymentIntentId,null);
 // The existing financial worker restores the provider's request/session binding before accepting a verified payment.
 await f.repo.transaction([],async tx=>{const request=(await tx.get("requests",f.booking.requestId))!;await tx.put("requests",{...request,paymentIntentId:intent.id});});
 const event=f.payments.event(intent);await booking.paymentEvent(event.payload,event.signature,now);await booking.paymentEvent(event.payload,event.signature,now);
 const bindings=await f.repo.transaction([],tx=>tx.find("audits",{requestId:f.booking.requestId,action:"BOOKING_POLICY_PAYMENT_BOUND"}));assert.equal(bindings.length,1);assert.equal(bindings[0]!.policyPayment!.acceptanceId,accepted.id);assert.equal(bindings[0]!.policyPayment!.sessionId,intent.id);
 assert.deepEqual(await f.repo.transaction([],tx=>tx.get("audits",accepted.id)),accepted);assert.equal((await booking.confirmation(f.booking.confirmationToken,now)).status,"CONFIRMED");
});

 test("revised legal provisions preserve mandatory rights, worker eligibility, and historical consent",async()=>{
 const html=renderToStaticMarkup(createElement(CurrentTerms)),previous=renderToStaticMarkup(createElement(PreviousTerms));
 for(const text of ["at least 18 years old","legally capable of entering contracts","existing worker account, verification, service-eligibility, licensing, or insurance requirements","deficient workmanship","property damage","personal injury","gross negligence","willful misconduct","Texas law governs","mandatory consumer-protection law","court of competent jurisdiction","do not require mandatory arbitration or waive class-action rights","one review per eligible appointment","Workers may report reviews but cannot edit or delete them","Historical reviews and moderation records","does not request browser location permission"])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/Destructive retention is not enabled|Location permission is optional/);assert.ok(previous.includes("Destructive retention is not enabled"));
 const {BOOKING_POLICY_RELEASES}=await import("../lib/policies/booking-consent"),{createHash}=await import("node:crypto"),f=await fixture(),release=BOOKING_POLICY_RELEASES.find(r=>r.versions.consent==="jf-booking-consent-v1-2026-12-09")!;
 assert.ok(release);assert.throws(()=>requirePolicyAcceptance({accepted:true,...release.versions}));
 const row={id:"booking-consent:"+createHash("sha256").update(f.booking.requestId+":"+JSON.stringify(release.versions)).digest("hex"),businessId:f.business.id,requestId:f.booking.requestId,action:"BOOKING_POLICY_ACCEPTED",actor:"CUSTOMER_RECEIPT",at:now.toISOString(),policyAcceptance:{accepted:true as const,...release.versions,statement:release.statement,policyHref:release.href,acceptedAt:now.toISOString(),paymentAttemptKey:"jf-fee:"+f.booking.requestId,snapshotId:f.booking.snapshot.id,pricingPolicyVersion:f.booking.snapshot.pricingPolicyVersion,bookingDisclosureVersion:f.booking.snapshot.policyDisclosureVersion}};
 await f.repo.transaction([],tx=>tx.put("audits",row));const original=structuredClone(row);await f.service.intent(f.booking.requestId,f.booking.confirmationToken,now);assert.deepEqual(await f.repo.transaction([],tx=>tx.get("audits",row.id)),original);
 });
