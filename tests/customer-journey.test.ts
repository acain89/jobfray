import test from "node:test";
import assert from "node:assert/strict";
import {MemoryRepository} from "../lib/core/repository";
import {modernAppointmentFixture} from "./appointment-fixtures";
import {input,now} from "./provider-fixtures";
import {bookingAcceptance} from "../lib/policies/booking-consent";
import {deliverNotifications} from "../lib/core/booking";
import {ProductionNotifications} from "../lib/integrations/notifications";
import {ResendAdapter} from "../lib/integrations/email";

async function fixture(){
 const f=await modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:25000});
 const selection={...input(f),contact:{name:"Distinct Customer",email:"customer@example.test",phone:"+12345678900",address:"",notes:"Private customer notes"}};
 await f.repo.transaction([],async tx=>{const b=(await tx.get("businesses",f.business.id))!;await tx.put("businesses",{...b,phone:"+19365550123",email:"business@example.test"});});
 const review=await f.service.preview(selection,now),booking=await f.service.checkout(selection,f.capability,"customer-journey",now,"synthetic-browser-capability-binding",review);
 return {...f,selection,booking};
}
async function confirm(f:Awaited<ReturnType<typeof fixture>>){const intent=await f.service.intent(f.booking.requestId,f.booking.confirmationToken,now,bookingAcceptance()),event=f.payments.event(intent);await f.service.paymentEvent(event.payload,event.signature,now);return {intent,event};}

test("pending redirects and repeated receipt reads cannot confirm, charge, allocate twice, or disclose business contacts",async()=>{
 const f=await fixture();let creates=0;const create=f.payments.create.bind(f.payments);f.payments.create=async value=>{creates++;return create(value);};
 const before=await f.repo.transaction([],tx=>tx.find("allocations",{requestId:f.booking.requestId}));
 for(let n=0;n<5;n++){const receipt=await f.service.confirmation(f.booking.confirmationToken,now);assert.equal(receipt.paymentResolution,"NOT_STARTED");assert.equal("request" in receipt,false);assert.doesNotMatch(JSON.stringify(receipt),/business@example.test|19365550123/);}
 assert.equal(creates,0);assert.deepEqual(await f.repo.transaction([],tx=>tx.find("allocations",{requestId:f.booking.requestId})),before);
 assert.equal((await f.repo.transaction([],tx=>tx.find("outbox",{kind:"QUOTE_BOOKING_CONFIRMED"}))).length,0);
});

test("delayed verified payment transitions the same protected receipt to one confirmed appointment with authoritative business contact",async()=>{
 const f=await fixture(),intent=await f.service.intent(f.booking.requestId,f.booking.confirmationToken,now,bookingAcceptance()),event=f.payments.event(intent),later=new Date(now.getTime()+60000);
 const pending=await f.service.confirmation(f.booking.confirmationToken,later);assert.equal(pending.paymentResolution,"VERIFYING");
 await f.service.paymentEvent(event.payload,event.signature,later);await f.service.paymentEvent(event.payload,event.signature,later);
 const receipt=await f.service.confirmation(f.booking.confirmationToken,later);assert.equal(receipt.paymentResolution,"CONFIRMED");assert.ok("request" in receipt&&receipt.request);
 assert.equal(receipt.request.businessPhone,"+19365550123");assert.equal(receipt.request.businessEmail,"business@example.test");assert.notEqual(receipt.request.businessPhone,receipt.request.contact.phone);assert.notEqual(receipt.request.businessEmail,receipt.request.contact.email);
 assert.equal((await f.repo.transaction([],tx=>tx.find("allocations",{requestId:f.booking.requestId,status:"CONFIRMED"}))).length,1);
 assert.equal((await f.repo.transaction([],tx=>tx.find("audits",{requestId:f.booking.requestId,action:"BOOKING_POLICY_ACCEPTED"}))).length,1);
 assert.equal((await f.repo.transaction([],tx=>tx.find("outbox",{key:"quote-customer-confirmed:"+f.booking.requestId}))).length,1);
});

test("expired unresolved attempts remain verifying until authoritative unpaid-session reconciliation completes",async()=>{
 const f=await fixture(),intent=await f.service.intent(f.booking.requestId,f.booking.confirmationToken,now,bookingAcceptance()),later=new Date(now.getTime()+16*60000);
 await f.service.reconcile(later);assert.equal((await f.service.confirmation(f.booking.confirmationToken,later)).paymentResolution,"VERIFYING");
 await f.repo.transaction([],tx=>tx.put("operations",{id:"checkout:"+intent.id,businessId:f.business.id,kind:"CHECKOUT_RECONCILE",state:"DONE",availableAt:later.toISOString(),attempts:1,leaseUntil:null,payload:{sessionId:intent.id,expiresAt:new Date(now.getTime()+900000).toISOString()}}));
 const receipt=await f.service.confirmation(f.booking.confirmationToken,later);assert.equal(receipt.paymentResolution,"UNPAID");assert.equal("request" in receipt,false);
 const event=f.payments.event(intent);await f.service.paymentEvent(event.payload,event.signature,later);
 const recovery=await f.service.confirmation(f.booking.confirmationToken,later);assert.equal(recovery.paymentResolution,"RECOVERY");assert.equal(recovery.refundState,"PENDING");assert.equal("request" in recovery,false);
});

test("invalid, revoked, and cross-quote receipt access cannot reveal another booking",async()=>{
 const f=await fixture();await assert.rejects(f.service.confirmation("invalid-receipt",now));await assert.rejects(f.service.receiptForQuote(f.booking.requestId,"another-quote"));
 await confirm(f);
 await f.repo.transaction([],tx=>tx.put("operations",{id:"receipt-state:"+f.booking.requestId,businessId:f.business.id,kind:"RECEIPT_STATE",state:"DONE",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{legacyDisabled:true,revoked:true,changedAt:now.toISOString()}}));
 await assert.rejects(f.service.confirmation(f.booking.confirmationToken,now));
});

test("confirmation email is delivered once with business contacts distinct from customer contacts",async()=>{
 const f=await fixture();await confirm(f);const messages:{to:string[];subject:string;text:string;html:string}[]=[];
 const email=new ResendAdapter("synthetic_email_key","JobFray <bookings@example.test>","https://jobfray.example.test",async(_url,init)=>{messages.push(JSON.parse(String(init.body)));return Response.json({id:"email_synthetic_"+messages.length});});
 const transport=new ProductionNotifications(f.repo,email,{origin:"https://jobfray.example.test"},async()=>{throw Error("Unexpected push request");},()=>now.getTime());
 await deliverNotifications(f.repo,transport,now,50);await deliverNotifications(f.repo,transport,now,50);
 const confirmations=messages.filter(m=>m.subject==="Your JobFray appointment is confirmed");assert.equal(confirmations.length,1);const message=confirmations[0]!;
 assert.deepEqual(message.to,["customer@example.test"]);assert.match(message.text,/Business phone: \(936\) 555-0123/);assert.match(message.text,/Business email: business@example.test/);assert.doesNotMatch(message.text,/\+12345678900|Private customer notes/);assert.match(message.html,/View your protected booking/);
 const queued=(await f.repo.transaction([],tx=>tx.find("outbox",{key:"quote-customer-confirmed:"+f.booking.requestId})))[0]!;assert.equal(queued.state,"SENT");
});

test("a forged early confirmation email cannot release contacts before successful confirmation",async()=>{
 const f=await fixture();let sends=0;const transport=new ProductionNotifications(f.repo,{send:async()=>{sends++;}},{origin:"https://jobfray.example.test"},async()=>{throw Error("Unexpected request");},()=>now.getTime());
 await assert.rejects(transport.send({id:"synthetic-early-confirmation",businessId:f.business.id,key:"synthetic-early-confirmation",kind:"QUOTE_BOOKING_CONFIRMED",channel:"EMAIL",destination:"customer@example.test",body:f.booking.confirmationToken,state:"PENDING",attempts:0,availableAt:now.toISOString(),leaseUntil:null}));assert.equal(sends,0);
});
