import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {CustomerAppointmentControls} from "../components/core/AppointmentControls";
import test from "node:test";
import assert from "node:assert/strict";
import { MemoryRepository } from "../lib/core/repository";
import { modernAppointmentFixture } from "./appointment-fixtures";
import { input,paid,now } from "./provider-fixtures";
import { saveOffering,saveResource } from "../lib/core/business";
import { archiveJob,workerJobs } from "../lib/core/worker-dashboard";
import { appointmentRecord,Appointments,reconcileClosureRefunds } from "../lib/core/appointments";
import { bookingAcceptance } from "../lib/policies/booking-consent";
import { createRequestCapability } from "../lib/core/request-capability";
import { descriptionSurface,foreground,contrastRatio,TRIM_COLORS,COMPONENT_COLORS,HISTORICAL_COMPONENT_COLORS } from "../lib/domain/website-colors";
const fixture=()=>modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:12500});
async function book(f:Awaited<ReturnType<typeof fixture>>,key="round2",confirm=true){const r=await f.service.checkout({...input(f),contact:{...input(f).contact,email:"customer@example.test"}},f.capability,key,now,"synthetic-browser-capability-binding");if(confirm)await paid(f,r);return r;}
async function facts(f:Awaited<ReturnType<typeof fixture>>){return f.repo.transaction([],async tx=>({requests:await tx.find("requests",{}),snapshots:await tx.find("snapshots",{}),allocations:await tx.find("allocations",{}),events:await tx.find("events",{})}));}

test("active appointment deletion atomically cancels, archives, releases capacity and queues one refund/notification under concurrent replay",async()=>{
 const f=await fixture(),r=await book(f),before=await facts(f);
 await assert.rejects(archiveJob(f.repo,undefined,f.business.id,r.requestId,0,now));
 await assert.rejects(archiveJob(f.repo,f.owner.token,"wrong-business",r.requestId,0,now));
 await Promise.all(Array.from({length:5},()=>archiveJob(f.repo,f.owner.token,f.business.id,r.requestId,0,now)));
 const after=await facts(f);assert.deepEqual(after.snapshots,before.snapshots);assert.deepEqual(after.events,before.events);assert.equal(after.allocations[0]!.status,"RELEASED");
 const c=await f.service.confirmation(r.confirmationToken);assert.equal(c.appointment?.state,"WORKER_CANCELLED");assert.equal(c.refundState,"PENDING");
 const result=await f.repo.transaction([],async tx=>({refunds:await tx.find("refunds",{requestId:r.requestId}),archives:await tx.find("operations",{kind:"JOB_ARCHIVE"}),notifications:await tx.find("outbox",{kind:"APPOINTMENT_CHANGED_CUSTOMER"})}));assert.equal(result.refunds.length,1);assert.equal(result.archives.length,1);assert.equal(result.notifications.length,1);assert.equal((await workerJobs(f.repo,f.owner.token,f.business.id,{},now)).counts.upcoming,0);
});

test("deletion with missing payment evidence remains independently reconcilable while owner account stays active",async()=>{
 const f=await fixture(),r=await book(f, "missing",false),intent=await f.service.intent(r.requestId,r.confirmationToken,now,bookingAcceptance());
 await f.repo.transaction([],async tx=>{const request=(await tx.get("requests",r.requestId))!;await tx.put("requests",{...request,status:"CONFIRMED",payment:"SUCCEEDED",confirmedAt:now.toISOString()});for(const a of await tx.find("allocations",{requestId:r.requestId}))await tx.put("allocations",{...a,status:"CONFIRMED",expiresAt:null});});
 await archiveJob(f.repo,f.owner.token,f.business.id,r.requestId,0,now);await reconcileClosureRefunds(f.repo,now);
 assert.equal(await f.repo.transaction([],tx=>tx.count("refunds",{requestId:r.requestId})),0);
 const e=f.payments.event(intent).payload,event=JSON.parse(e) as {eventId:string;paymentId:string;amountCents:number};
 await f.repo.transaction([],async tx=>{await tx.put("events",{id:event.eventId,businessId:f.business.id,requestId:r.requestId,providerId:event.paymentId,amountCents:event.amountCents,currency:"USD",processedAt:now.toISOString()});});
 const later=new Date(now.getTime()+61000);await Promise.all([reconcileClosureRefunds(f.repo,later),reconcileClosureRefunds(f.repo,later)]);assert.equal(await f.repo.transaction([],tx=>tx.count("refunds",{requestId:r.requestId})),1);
});

for(const change of ["duration","price","deactivate","add","increase-capacity","decrease-capacity","hours","days","interval"] as const)test("configuration is prospective for confirmed appointments and unexpired holds: "+change,async()=>{
 const f=await fixture();await saveResource(f.repo,f.owner.token,f.business.id,f.resource.id,{name:f.resource.name,capacity:3,hours:f.resource.hours},now);
 const first=await book(f),held=await book(f,"held",false),before=await facts(f),c=f.offering.configurations[0]!;if(c.mode!=="SERVICE")throw Error();
 if(["duration","price","deactivate","add"].includes(change))await saveOffering(f.repo,f.owner.token,f.business.id,change==="add"?null:f.offering.id,{name:change==="add"?"Another service":f.offering.name,description:f.offering.description,photos:[],active:change!=="deactivate",resourceId:f.resource.id,configurations:[{...c,durationMinutes:change==="duration"?180:c.durationMinutes,price:change==="price"?{kind:"FIXED",cents:25000}:c.price}]},now);
 else {const closed={weekly:{"0":[{start:540,end:600}]},exceptions:{},blocked:[]},businessHours=change==="hours"||change==="days"?closed:undefined;await saveResource(f.repo,f.owner.token,f.business.id,f.resource.id,{name:f.resource.name,capacity:change==="decrease-capacity"?1:change==="increase-capacity"?4:3,hours:change==="interval"?{...f.resource.hours,startIntervalMinutes:90}:f.resource.hours,...(businessHours?{businessHours}:{})},now);}
 assert.deepEqual(await facts(f),before);await paid(f,held);const after=await facts(f);assert.deepEqual(after.snapshots,before.snapshots);for(const original of before.allocations){const current=after.allocations.find(a=>a.id===original.id)!;assert.deepEqual({...current,status:original.status,expiresAt:original.expiresAt},original);}assert.equal((await f.service.confirmation(first.confirmationToken)).appointment?.state,"CONFIRMED");assert.equal((await f.service.confirmation(held.confirmationToken)).request?.status,"CONFIRMED");
 const browser="different-round2-customer",cap=(await createRequestCapability(f.repo,f.business.id,browser,now)).capability;
 if(change==="decrease-capacity"||change==="deactivate"||change==="duration"||change==="hours"||change==="days"||change==="interval")await assert.rejects(f.service.checkout(input(f),cap,"new-booking",now,browser));
 if(change==="price"){const review=await f.service.preview(input(f),now);assert.equal(review.underlyingSubtotalCents,25000);}
});

test("all curated banner and description colors retain readable contrast",()=>{for(const trim of TRIM_COLORS)assert.ok(contrastRatio(trim,foreground(trim))>=4.5);for(const color of [...COMPONENT_COLORS,...HISTORICAL_COMPONENT_COLORS]){const inset=descriptionSurface(color);assert.notEqual(inset.background.toLowerCase(),color.toLowerCase());assert.ok(contrastRatio(inset.background,inset.ink)>=4.5);}});


test("deleting an appointment with a pending no-show claim preserves evidence and records cancellation rather than account closure",async()=>{
 const f=await fixture(),r=await book(f),later=new Date("2026-11-24T18:00:00Z");
 await new Appointments(f.repo,f.geo).customer(r.confirmationToken,r.requestId,"no-show",{evidence:"Synthetic arrival claim retained for audit"},later);
 await archiveJob(f.repo,f.owner.token,f.business.id,r.requestId,1,later);
 const c=await f.service.confirmation(r.confirmationToken);assert.equal(c.appointment?.state,"WORKER_CANCELLED");assert.equal(c.appointment?.noShowStatus,"RESOLVED_BY_CANCELLATION");
 const claim=await f.repo.transaction([],tx=>tx.get("operations","no-show:"+r.requestId));assert.equal(claim?.state,"DONE");assert.equal(claim?.payload.decision,"WORKER_CANCELLED");assert.equal(claim?.payload.evidence,"Synthetic arrival claim retained for audit");assert.equal(await f.repo.transaction([],tx=>tx.count("refunds",{requestId:r.requestId})),1);
});


test("archiving a completed appointment with a pending later no-show claim preserves independent review and financial history",async()=>{
 const f=await fixture(),r=await book(f),later=new Date("2026-11-24T18:00:00Z"),appointments=new Appointments(f.repo,f.geo);
 await appointments.worker(f.owner.token,f.business.id,r.requestId,"complete",{version:0},later);await appointments.customer(r.confirmationToken,r.requestId,"no-show",{evidence:"Historical completed appointment claim"},later);
 const before=await f.repo.transaction([],async tx=>({appointment:await appointmentRecord(tx,(await tx.get("requests",r.requestId))!),claim:await tx.get("operations","no-show:"+r.requestId),refunds:await tx.find("refunds",{})}));
 await archiveJob(f.repo,f.owner.token,f.business.id,r.requestId,2,later);
 assert.deepEqual(await f.repo.transaction([],async tx=>({appointment:await appointmentRecord(tx,(await tx.get("requests",r.requestId))!),claim:await tx.get("operations","no-show:"+r.requestId),refunds:await tx.find("refunds",{})})),before);
});


test("cancellation resolves customer claim copy without falsely claiming administrative adjudication",()=>{
 const html=renderToStaticMarkup(createElement(CustomerAppointmentControls,{requestId:"synthetic",appointment:{state:"WORKER_CANCELLED",version:3,start:now.toISOString(),end:now.toISOString(),noShowStatus:"RESOLVED_BY_CANCELLATION"},onSaved:()=>{}}));
 assert.match(html,/appointment was cancelled/);assert.doesNotMatch(html,/review completed|claim was not approved|being reviewed/);
});
