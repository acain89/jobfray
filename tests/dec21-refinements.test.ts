import {createRequestCapability} from "../lib/core/request-capability";
import {saveServiceArea} from "../lib/core/geography-management";
import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {MemoryRepository} from "../lib/core/repository";
import {modernAppointmentFixture} from "./appointment-fixtures";
import {input,paid,now} from "./provider-fixtures";
import {bookingAcceptance} from "../lib/policies/booking-consent";
import {deleteAccount} from "../lib/core/account-deletion";
import {Appointments,reconcileClosureRefunds} from "../lib/core/appointments";
import {refundAuthorized} from "../lib/core/refund-authorization";
import {autosave,publishedSite,saveProfile,saveOffering,adoptSimplifiedSchedule,saveResource,saveServiceCategory} from "../lib/core/business";
import {quoteOperation} from "../lib/core/quotes";
import {freeQuote} from "../lib/domain/quotes";
import {hash,session} from "../lib/core/security";
import {OfferingForm} from "../components/core/ManagementForms";
import {PublicationPanel} from "../components/core/PublicationPanel";
import {siteCalendar} from "../lib/core/site-calendar";
import {schedulePreviewDetails,offeringPreviewDraft} from "../lib/domain/schedule-preview";
import {emptyOnboarding} from "../lib/domain/onboarding";
const password="Synthetic secure password 42!";
const fixture=()=>modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:12500});
async function confirmed(f:Awaited<ReturnType<typeof fixture>>){const selection={...input(f),contact:{...input(f).contact,email:"customer@example.test"}},r=await f.service.checkout(selection,f.capability,"closure-booking",now,"synthetic-browser-capability-binding");await paid(f,r);return r;}

test("closure cancels outstanding confirmed appointment, preserves snapshots, queues authorized refund and notification",async()=>{
 const f=await fixture(),r=await confirmed(f),before=await f.repo.transaction([],async tx=>({snapshots:await tx.find("snapshots",{}),events:await tx.find("events",{})}));
 await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);
 const c=await f.service.confirmation(r.confirmationToken);assert.equal(c.appointment?.state,"WORKER_CANCELLED");assert.equal(c.refundState,"PENDING");assert.equal(await publishedSite(f.repo,f.business.slug),null);
 const rows=await f.repo.transaction([],async tx=>({snapshots:await tx.find("snapshots",{}),events:await tx.find("events",{}),refunds:await tx.find("refunds",{}),allocations:await tx.find("allocations",{status:"CONFIRMED"}),notifications:await tx.find("outbox",{kind:"APPOINTMENT_CHANGED_CUSTOMER"})}));assert.deepEqual(rows.snapshots,before.snapshots);assert.deepEqual(rows.events,before.events);assert.equal(rows.refunds.length,1);assert.equal(rows.allocations.length,0);assert.equal(rows.notifications.length,1);assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,rows.refunds[0]!,[])),true);await assert.rejects(f.repo.transaction([],tx=>session(tx,f.owner.token,now)));
});

test("concurrent account closure cannot duplicate cancellations, refunds or notifications",async()=>{
 const f=await fixture();await confirmed(f);const results=await Promise.allSettled(Array.from({length:4},()=>deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now)));assert.ok(results.some(r=>r.status==="fulfilled"));for(const [table,filter] of [["refunds",{}],["outbox",{kind:"APPOINTMENT_CHANGED_CUSTOMER"}]] as const)assert.equal(await f.repo.transaction([],tx=>tx.count(table,filter)),1);
});

test("unresolved refunds and provider jobs survive closure and remain authorized for independent processing",async()=>{
 const f=await fixture(),r=await confirmed(f);await new Appointments(f.repo,f.geo).worker(f.owner.token,f.business.id,r.requestId,"cancel",{version:0},now);
 await f.repo.transaction([],tx=>tx.put("operations",{id:"pending-financial",businessId:f.business.id,kind:"CHECKOUT_RECONCILE",state:"PENDING",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{sessionId:"synthetic-pending-session"}}));
 await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);const refund=(await f.repo.transaction([],tx=>tx.find("refunds",{})))[0]!;assert.equal(refund.state,"REQUIRED");assert.equal(await f.repo.transaction([],tx=>refundAuthorized(tx,refund,[])),true);assert.equal((await f.repo.transaction([],tx=>tx.get("operations","pending-financial")))?.state,"PENDING");
 await f.repo.transaction([],tx=>tx.put("operations",{id:"closure-refund:"+r.requestId,businessId:f.business.id,kind:"ACCOUNT_CLOSURE_REFUND",state:"PENDING",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{requestId:r.requestId,actor:f.business.ownerId}}));
 await Promise.all([reconcileClosureRefunds(f.repo,now),reconcileClosureRefunds(f.repo,now)]);assert.equal(await f.repo.transaction([],tx=>tx.count("refunds",{})),1);assert.equal((await f.repo.transaction([],tx=>tx.get("operations","closure-refund:"+r.requestId)))?.state,"DONE");
});

test("payment arriving after account closure cannot confirm or allocate and creates one remediation",async()=>{
 const f=await fixture(),r=await f.service.checkout(input(f),f.capability,"late-closure",now,"synthetic-browser-capability-binding"),intent=await f.service.intent(r.requestId,r.confirmationToken,now,bookingAcceptance());await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);const event=f.payments.event(intent);await Promise.all([f.service.paymentEvent(event.payload,event.signature,now),f.service.paymentEvent(event.payload,event.signature,now)]);assert.equal(await f.repo.transaction([],tx=>tx.count("refunds",{requestId:r.requestId})),1);assert.equal(await f.repo.transaction([],tx=>tx.count("allocations",{status:"CONFIRMED"})),0);assert.equal((await f.repo.transaction([],tx=>tx.get("requests",r.requestId)))?.confirmedAt,null);
});

test("account closure closes submitted and responded quotes while preserving response/history",async()=>{
 const f=await fixture();for(const state of ["SUBMITTED","RESPONDED"] as const){const q=freeQuote({id:"closure-quote-"+state,businessId:f.business.id,offeringId:f.offering.id,businessName:f.business.name,serviceName:f.offering.name,browserHash:hash(state),guardId:"guard-"+state,payloadHash:hash("payload"),keyVersion:"v1",version:1,state,createdAt:now.toISOString(),expiresAt:new Date(now.getTime()+86400000).toISOString(),respondedAt:state==="RESPONDED"?now.toISOString():null,contact:{name:"Synthetic customer",email:"customer@example.test",phone:"+15125550124",address:""},description:"Synthetic quote work",photos:[],fulfillment:"STOREFRONT",area:"Service area 78701",response:state==="RESPONDED"?{price:{kind:"FIXED",cents:12500},included:"LABOR_ONLY",reasons:[]}:null,pendingBookingId:null,convertedBookingId:null});await f.repo.transaction([],tx=>tx.put("operations",quoteOperation(q)));}
 await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);const rows=await f.repo.transaction([],tx=>tx.find("operations",{kind:"FREE_QUOTE"}));assert.equal(rows.length,2);for(const r of rows)assert.equal(freeQuote(r.payload).state,"DECLINED");assert.ok(rows.some(r=>freeQuote(r.payload).response));
});

test("obsolete rescheduling rejects at service boundary without changing financial or scheduling history",async()=>{
 const f=await fixture(),r=await confirmed(f),before=await f.service.confirmation(r.confirmationToken,now);await assert.rejects(new Appointments(f.repo,f.geo).worker(f.owner.token,f.business.id,r.requestId,"reschedule",{version:0},now),/no longer/);assert.deepEqual(await f.service.confirmation(r.confirmationToken,now),before);
});

test("saved published content, themes and profile wording become live atomically without republishing",async()=>{
 const f=await fixture(),b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;await autosave(f.repo,f.owner.token,b.id,b.revision,{...b.draft,description:"Updated live wording",theme:{...b.draft.theme,page:2}},now);let live=await publishedSite(f.repo,b.slug);assert.equal(live?.content.description,"Updated live wording");assert.equal(live?.content.theme.page,2);assert.equal((await f.repo.transaction([],tx=>tx.get("businesses",b.id)))!.description,"Updated live wording");
 await saveProfile(f.repo,f.owner.token,{name:b.name,slug:b.slug,category:b.category,description:"Saved profile slogan",email:b.email,phone:b.phone,address:b.address,addressPublic:false,city:b.city,zip:b.zip,latitude:b.latitude,longitude:b.longitude,timeZone:b.timeZone,modes:b.modes,directory:b.directory},now);live=await publishedSite(f.repo,b.slug);assert.equal(live?.content.description,"Saved profile slogan");const current=(await f.repo.transaction([],tx=>tx.get("businesses",b.id)))!;assert.deepEqual(current.draft,current.published);await assert.rejects(autosave(f.repo,f.owner.token,b.id,current.revision,{...current.draft,description:"<script>bad</script>"},now));assert.equal((await publishedSite(f.repo,b.slug))?.content.description,"Saved profile slogan");
 const html=renderToStaticMarkup(createElement(PublicationPanel,{business:current,url:"/sites/fixture",onSaved:()=>{}}));assert.match(html,/Published!/);assert.doesNotMatch(html,/Publish Changes|Publish Website/);const longSlogan="Thoughtful local work. ".repeat(110).trim();const latest=(await f.repo.transaction([],tx=>tx.get("businesses",b.id)))!;await autosave(f.repo,f.owner.token,b.id,latest.revision,{...latest.draft,description:longSlogan},now);assert.equal((await publishedSite(f.repo,b.slug))?.content.description,longSlogan);
});

test("owner-reported 9-6 schedule distinguishes 60-minute nine starts from 180-minute seven/eight constraints",async()=>{
 const f=await fixture(),weekly=Object.fromEntries(Array.from({length:7},(_,n)=>[n,[{start:540,end:1080}]])),hours={weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,[{start:0,end:1440}]])),exceptions:{},blocked:[],appointments:{version:1 as const,noticeMinutes:0,weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,{first:540,count:9,spacing:60}]))}};
 await adoptSimplifiedSchedule(f.repo,f.owner.token,f.business.id,{hours,capacity:1,storefrontHours:{weekly,exceptions:{},blocked:[]},revision:(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!.revision,confirmed:true},now);
 const o=(await f.repo.transaction([],tx=>tx.get("offerings",f.offering.id)))!,c=o.configurations[0]!;if(c.mode!=="SERVICE")throw Error();const base=emptyOnboarding().draft;let draft={...base,profile:{...base.profile,timeZone:f.business.timeZone},schedule:{...base.schedule,capacity:"1",hours,storefrontHours:{weekly,exceptions:{},blocked:[]}}};
 for(const [duration,spacing,count,last] of [[60,60,9,1020],[180,60,7,900],[180,50,8,890]] as const){const saved=await saveOffering(f.repo,f.owner.token,f.business.id,o.id,{name:"Fries",description:o.description,photos:o.photos,active:true,resourceId:o.resourceId,configurations:[{...c,durationMinutes:duration,bufferBefore:0,bufferAfter:0}]},now);draft={...draft,schedule:{...draft.schedule,hours:{...hours,appointments:{...hours.appointments,weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,{first:540,count:9,spacing}]))}}}};const preview=schedulePreviewDetails(offeringPreviewDraft(draft,[saved]),2,now);assert.equal(preview.times.length,count);assert.equal(preview.times.at(-1),last);if(duration===180)assert.ok(preview.reasons.length);if(spacing===60){const calendar=await siteCalendar(f.repo,undefined,f.business.id,o.id,"STOREFRONT",false,now);assert.equal(calendar.days.find(d=>d.date==="2026-11-24")?.slots.length,count);}}
});

test("new disclosure removes managed rescheduling while historical disclosure remains immutable",async()=>{
 const {disclosureForPolicy,APPOINTMENT_DISCLOSURE_VERSION,CURRENT_APPOINTMENT_DISCLOSURE_VERSION}=await import("../lib/core/model");const pricing="jobfray-booking-fee-v3-2026-11-27";assert.match(disclosureForPolicy(pricing,APPOINTMENT_DISCLOSURE_VERSION),/documented customer agreement/);assert.match(disclosureForPolicy(pricing,CURRENT_APPOINTMENT_DISCLOSURE_VERSION),/no rescheduling system/);assert.equal(disclosureForPolicy(pricing),disclosureForPolicy(pricing,APPOINTMENT_DISCLOSURE_VERSION));
});

test("invalid batches make no changes and malformed closure jobs cannot block independent reconciliation",async()=>{
 const f=await fixture(),r=await confirmed(f);await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);await f.repo.transaction([],async tx=>{for(const [id,requestId] of [["closure-bad-job","missing-request"],["closure-good-job",r.requestId]] as const)await tx.put("operations",{id,businessId:f.business.id,kind:"ACCOUNT_CLOSURE_REFUND",state:"PENDING",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{requestId,actor:f.business.ownerId}});});
 await assert.rejects(f.service.reconcile(now,1000),/batch limit/);assert.equal((await f.repo.transaction([],tx=>tx.get("operations","closure-good-job")))?.state,"PENDING");await reconcileClosureRefunds(f.repo,now);assert.equal((await f.repo.transaction([],tx=>tx.get("operations","closure-bad-job")))?.state,"FAILED");assert.equal((await f.repo.transaction([],tx=>tx.get("operations","closure-good-job")))?.state,"DONE");assert.equal(await f.repo.transaction([],tx=>tx.count("refunds",{})),1);
});

test("saved services, prices, category, hours and service area are live without republishing or rewriting bookings",async()=>{
 const f=await fixture(),booked=await confirmed(f),before=await f.repo.transaction([],tx=>tx.find("snapshots",{requestId:booked.requestId}));const c=f.offering.configurations[0]!;if(c.mode!=="SERVICE")throw Error();await saveOffering(f.repo,f.owner.token,f.business.id,f.offering.id,{name:"Updated live service",description:f.offering.description,photos:[],active:true,resourceId:f.resource.id,configurations:[{...c,price:{kind:"FIXED",cents:1500}}]},now);await saveServiceCategory(f.repo,f.owner.token,f.business.id,"landscaping",now);
 const opening={weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,[{start:540,end:1080}]])),exceptions:{},blocked:[]};await saveResource(f.repo,f.owner.token,f.business.id,f.resource.id,{name:f.resource.name,capacity:1,hours:opening,businessHours:opening},now);const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;await saveServiceArea(f.repo,f.owner.token,b.id,{zip:"78701",maximumTravelMiles:30,revision:b.revision,confirmed:true},f.geo,now);
 const live=await publishedSite(f.repo,b.slug);assert.equal(live?.category,"landscaping");assert.equal(live?.offerings[0]?.name,"Updated live service");assert.deepEqual(live?.offerings[0]?.configurations[0]?.price,{kind:"FIXED",cents:1500});assert.deepEqual(live?.storefrontHours,opening);assert.equal(live?.serviceAreaZip,"78701");assert.deepEqual(await f.repo.transaction([],tx=>tx.find("snapshots",{requestId:booked.requestId})),before);const calendar=await siteCalendar(f.repo,undefined,b.id,f.offering.id,"STOREFRONT",false,now);assert.ok(calendar.days.find(d=>d.date==="2026-11-24")?.slots.length);
});

test("historical phone-only appointments create durable operator contact follow-up without pretending email delivery",async()=>{
 const f=await fixture(),r=await f.service.checkout(input(f),f.capability,"phone-only-closure",now,"synthetic-browser-capability-binding");await paid(f,r);await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);const job=await f.repo.transaction([],tx=>tx.get("operations","closure-contact:"+r.requestId));assert.equal(job?.state,"FAILED");assert.equal(job?.payload.failure,"CUSTOMER_EMAIL_UNAVAILABLE");assert.equal(await f.repo.transaction([],tx=>tx.count("outbox",{kind:"APPOINTMENT_CHANGED_CUSTOMER"})),0);assert.equal((await f.service.confirmation(r.confirmationToken)).appointment?.state,"WORKER_CANCELLED");
});

test("legacy generated preview retains real buffers and matches customer eligibility instead of dropping occupied time",async()=>{
 const f=await fixture(),c=f.offering.configurations[0]!;if(c.mode!=="SERVICE")throw Error();const weekly=Object.fromEntries(Array.from({length:7},(_,n)=>[n,[{start:540,end:1080}]])),hours={weekly,exceptions:{},blocked:[],appointments:{version:1 as const,noticeMinutes:0,weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,{first:540,count:9,spacing:60}]))}},base=emptyOnboarding().draft,draft=offeringPreviewDraft({...base,profile:{...base.profile,timeZone:f.business.timeZone},schedule:{...base.schedule,capacity:"1",hours,storefrontHours:{weekly,exceptions:{},blocked:[]}}},[f.offering]),config={...c,durationMinutes:60,bufferBefore:0,bufferAfter:120};
 const preview=schedulePreviewDetails(draft,2,now,config);assert.equal(preview.times.length,7);assert.equal(preview.times.at(-1),900);const {eligibleSlots}=await import("../lib/core/availability");const customer=eligibleSlots({...f.business,storefrontHours:{weekly,exceptions:{},blocked:[]}},f.offering.id,config,{...f.resource,hours},"STOREFRONT","2026-11-24",now,[]);assert.equal(customer.length,preview.times.length);assert.ok(preview.reasons.length);
});

test("confirmed production facts reproduce locally: Fries three hours gives seven starts; saving one hour gives nine",async()=>{
 const f=await fixture(),config=f.offering.configurations[0]!;if(config.mode!=="SERVICE")throw Error();
 const save=(name:string,id:string|null,durationMinutes:number,resourceId=f.resource.id)=>saveOffering(f.repo,f.owner.token,f.business.id,id,{name,description:"Synthetic scheduling reproduction",photos:[],active:true,resourceId,configurations:[{...config,durationMinutes,bufferBefore:0,bufferAfter:0,fulfillments:["STOREFRONT"]}]},now);
 const fries=await save("Fries",f.offering.id,180),flipping=await save("Flipping",null,60),frying=await save("Frying",null,60),weekly=Object.fromEntries(Array.from({length:7},(_,n)=>[n,[{start:540,end:1080}]])),hours={weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,[{start:0,end:1440}]])),exceptions:{},blocked:[],appointments:{version:1 as const,noticeMinutes:0,weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,{first:540,count:9,spacing:60}]))}},opening={weekly,exceptions:{},blocked:[]};
 await adoptSimplifiedSchedule(f.repo,f.owner.token,f.business.id,{hours,capacity:1,storefrontHours:opening,confirmed:true,revision:(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!.revision},now);
 const count=async(id:string)=>(await siteCalendar(f.repo,undefined,f.business.id,id,"STOREFRONT",false,now)).days.find(d=>d.date==="2026-11-24")!.slots;
 assert.equal((await count(fries.id)).length,7);assert.equal((await count(fries.id)).at(-1)!.startLocal,"2026-11-24T15:00");for(const other of [flipping,frying])assert.equal((await count(other.id)).length,9);
 const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!,before=(await f.repo.transaction([],tx=>tx.get("offerings",fries.id)))!,base=emptyOnboarding().draft,draft={...base,profile:{...base.profile,timeZone:b.timeZone},schedule:{...base.schedule,capacity:"1",hours,storefrontHours:opening}};
 assert.equal(before.configurations[0]!.mode==="SERVICE"&&before.configurations[0]!.durationMinutes,180);assert.equal(schedulePreviewDetails(offeringPreviewDraft(draft,[before]),2,now).times.length,7);
 await save("Fries",fries.id,60,b.schedulingResourceId!);const after=(await f.repo.transaction([],tx=>tx.get("offerings",fries.id)))!;assert.equal(after.configurations[0]!.mode==="SERVICE"&&after.configurations[0]!.durationMinutes,60);assert.equal(schedulePreviewDetails(offeringPreviewDraft(draft,[after]),2,now).times.length,9);const starts=await count(fries.id);assert.equal(starts.length,9);assert.equal(starts.at(-1)!.startLocal,"2026-11-24T17:00");for(const other of [flipping,frying]){const c=(await f.repo.transaction([],tx=>tx.get("offerings",other.id)))!.configurations[0]!;assert.equal(c.mode==="SERVICE"&&c.durationMinutes,60);}
});


async function sharedWorkerFixture(){
 const f=await fixture(),c=f.offering.configurations[0]!;if(c.mode!=="SERVICE")throw Error();
 const save=(name:string,id:string|null,durationMinutes:number)=>saveOffering(f.repo,f.owner.token,f.business.id,id,{name,description:"Synthetic shared worker",photos:[],active:true,resourceId:f.resource.id,configurations:[{...c,durationMinutes,bufferBefore:0,bufferAfter:0,fulfillments:["STOREFRONT"]}]},now);
 const fries=await save("Fries",f.offering.id,180),flipping=await save("Flipping",null,60),frying=await save("Frying",null,60),opening={weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,[{start:540,end:1080}]])),exceptions:{},blocked:[]},hours={...opening,appointments:{version:1 as const,noticeMinutes:0,weekly:Object.fromEntries(Array.from({length:7},(_,n)=>[n,{first:540,count:9,spacing:60}]))}};
 const adopt=async()=>adoptSimplifiedSchedule(f.repo,f.owner.token,f.business.id,{hours,capacity:1,storefrontHours:opening,confirmed:true,revision:(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!.revision},now);
 const selection=(o:typeof fries,start:number)=>({...input(f),offeringId:o.id,startLocal:"2026-11-24T"+String(start).padStart(2,"0")+":00",endLocal:"2026-11-24T"+String(start+(o.id===fries.id?3:1)).padStart(2,"0")+":00"});
 return {...f,fries,flipping,frying,adopt,selection};
}

test("one worker's confirmed 11 AM three-hour job blocks overlapping starts across every service, including after schedule adoption",async()=>{
 const f=await sharedWorkerFixture();const held=await f.service.checkout(f.selection(f.fries,11),f.capability,"shared-long-job",now,"synthetic-browser-capability-binding");
 await assert.rejects(f.service.checkout(f.selection(f.flipping,12),f.capability,"held-conflict",now,"synthetic-browser-capability-binding"),/capacity/);await paid(f,held);
 for(const adopted of [false,true]){if(adopted)await f.adopt();for(const o of [f.fries,f.flipping,f.frying]){const slots=(await siteCalendar(f.repo,undefined,f.business.id,o.id,"STOREFRONT",false,now)).days.find(d=>d.date==="2026-11-24")!.slots,overlaps=o.id===f.fries.id?[9,10,11,12,13]:[11,12,13];for(const hour of overlaps){const local="2026-11-24T"+String(hour).padStart(2,"0")+":00";assert.equal(slots.find(s=>s.startLocal===local)?.remaining,0);const browser=`synthetic-capacity-${adopted}-${o.id}-${hour}`,cap=(await createRequestCapability(f.repo,f.business.id,browser,now)).capability;await assert.rejects(f.service.checkout(f.selection(o,hour),cap,`blocked-${adopted}-${o.id}-${hour}`,now,browser),/capacity/);}assert.ok(slots.some(s=>s.startLocal==="2026-11-24T14:00"&&s.remaining===1));if(o.id!==f.fries.id)assert.ok(slots.some(s=>s.startLocal==="2026-11-24T10:00"&&s.remaining===1));}}
 const rows=await f.repo.transaction([],async tx=>({requests:await tx.count("requests",{businessId:f.business.id}),allocations:await tx.find("allocations",{businessId:f.business.id,status:"CONFIRMED"})}));assert.equal(rows.requests,1);assert.equal(rows.allocations.length,1);assert.equal(rows.allocations[0]!.requestId,held.requestId);
});

test("simultaneous cross-service checkouts and payment replays cannot duplicate a shared worker allocation",async()=>{
 const f=await sharedWorkerFixture();await f.adopt();const services=[f.fries,f.flipping,f.frying,f.fries,f.flipping,f.frying],attempts=await Promise.allSettled(services.map((o,i)=>f.service.checkout(f.selection(o,11),f.capability,"shared-race-"+i,now,"synthetic-browser-capability-binding"))),wins=attempts.flatMap((r,i)=>r.status==="fulfilled"?[{result:r.value,index:i}]:[]);assert.equal(wins.length,1);for(const r of attempts)if(r.status==="rejected")assert.match(String(r.reason),/capacity/);
 const winner=wins[0]!,replays=await Promise.all(Array.from({length:4},()=>f.service.checkout(f.selection(services[winner.index]!,11),f.capability,"shared-race-"+winner.index,now,"synthetic-browser-capability-binding")));assert.ok(replays.every(r=>r.requestId===winner.result.requestId));assert.equal(await f.repo.transaction([],tx=>tx.count("allocations",{businessId:f.business.id,status:"HELD"})),1);
 const intent=await f.service.intent(winner.result.requestId,winner.result.confirmationToken,now,bookingAcceptance()),event=f.payments.event(intent);await Promise.all(Array.from({length:5},()=>f.service.paymentEvent(event.payload,event.signature,now)));
 const rows=await f.repo.transaction([],async tx=>({requests:await tx.find("requests",{businessId:f.business.id}),allocations:await tx.find("allocations",{businessId:f.business.id,status:"CONFIRMED"}),events:await tx.count("events",{businessId:f.business.id})}));assert.equal(rows.requests.length,1);assert.equal(rows.requests[0]!.status,"CONFIRMED");assert.equal(rows.allocations.length,1);assert.equal(rows.allocations[0]!.units,1);assert.equal(rows.events,1);
});


test("legacy count, first start and weekly available-day copies cannot restrict business-derived starts",async()=>{
 const f=await sharedWorkerFixture();await f.adopt();const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!,r=(await f.repo.transaction([],tx=>tx.get("resources",b.schedulingResourceId!)))!;
 const legacy:import("../lib/core/model").Hours={...r.hours,weekly:{},appointments:{version:1 as const,noticeMinutes:0,weekly:{1:{first:900,count:1,spacing:60}}}};delete legacy.startIntervalMinutes;
 await saveResource(f.repo,f.owner.token,b.id,r.id,{name:r.name,capacity:1,hours:legacy},now);
 const calendar=await siteCalendar(f.repo,undefined,b.id,f.flipping.id,"STOREFRONT",false,now),slots=calendar.days.find(d=>d.date==="2026-11-24")!.slots;assert.equal(slots.length,9);assert.equal(slots[0]!.startLocal,"2026-11-24T09:00");assert.equal(slots.at(-1)!.endLocal,"2026-11-24T18:00");
 await assert.rejects(f.service.checkout({...f.selection(f.flipping,11),startLocal:"2026-11-24T11:30",endLocal:"2026-11-24T12:30"},f.capability,"off-grid",now,"synthetic-browser-capability-binding"),/start time/);
 const allowed=await f.service.checkout(f.selection(f.flipping,17),f.capability,"legacy-count-ignored",now,"synthetic-browser-capability-binding");assert.ok(allowed.requestId);
});

test("two-worker capacity permits overlapping services up to two and rejects the third server-side",async()=>{
 const f=await sharedWorkerFixture();await f.adopt();const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!,r=(await f.repo.transaction([],tx=>tx.get("resources",b.schedulingResourceId!)))!;await saveResource(f.repo,f.owner.token,b.id,r.id,{name:r.name,capacity:2,hours:r.hours},now);
 const a=await f.service.checkout(f.selection(f.fries,11),f.capability,"capacity-two-long",now,"synthetic-browser-capability-binding");await paid(f,a);const second=await f.service.checkout(f.selection(f.flipping,12),f.capability,"capacity-two-short",now,"synthetic-browser-capability-binding");await paid(f,second);
 await assert.rejects(f.service.checkout(f.selection(f.frying,12),f.capability,"capacity-two-exhausted",now,"synthetic-browser-capability-binding"),/capacity/);
 const calendar=await siteCalendar(f.repo,undefined,b.id,f.frying.id,"STOREFRONT",false,now),slots=calendar.days.find(d=>d.date==="2026-11-24")!.slots;assert.equal(slots.find(s=>s.startLocal==="2026-11-24T12:00")!.remaining,0);assert.equal(slots.find(s=>s.startLocal==="2026-11-24T13:00")!.remaining,1);assert.equal(await f.repo.transaction([],tx=>tx.count("allocations",{businessId:b.id,status:"CONFIRMED"})),2);
});

test("owner preview uses live shared allocations, supports unsaved settings and rejects unauthenticated overrides",async()=>{
 const f=await sharedWorkerFixture();await f.adopt();const booked=await f.service.checkout(f.selection(f.fries,11),f.capability,"preview-long",now,"synthetic-browser-capability-binding");await paid(f,booked);const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!,r=(await f.repo.transaction([],tx=>tx.get("resources",b.schedulingResourceId!)))!,overrides={hours:r.hours,storefrontHours:b.storefrontHours!,capacity:1};
 await assert.rejects(siteCalendar(f.repo,undefined,b.id,f.flipping.id,"STOREFRONT",true,now,overrides));await assert.rejects(siteCalendar(f.repo,f.owner.token,b.id,f.flipping.id,"STOREFRONT",false,now,overrides));
 const manager=await siteCalendar(f.repo,f.owner.token,b.id,f.flipping.id,"STOREFRONT",true,now,overrides),customer=await siteCalendar(f.repo,undefined,b.id,f.flipping.id,"STOREFRONT",false,now);assert.deepEqual(manager.days.map(({reasons,...day})=>{void reasons;return day;}),customer.days);
 const unsaved=await siteCalendar(f.repo,f.owner.token,b.id,f.flipping.id,"STOREFRONT",true,now,{...overrides,capacity:2});assert.equal(unsaved.days.find(d=>d.date==="2026-11-24")!.slots.find(s=>s.startLocal==="2026-11-24T12:00")!.remaining,1);assert.equal((await f.repo.transaction([],tx=>tx.get("resources",r.id)))!.capacity,1);
});


test("legacy separate service pools cannot bypass the one business worker capacity",async()=>{
 const f=await sharedWorkerFixture(),alternate=await saveResource(f.repo,f.owner.token,f.business.id,null,{name:"Legacy second pool",capacity:1,hours:f.resource.hours},now),c=f.frying.configurations[0]!;
 await saveOffering(f.repo,f.owner.token,f.business.id,f.frying.id,{name:f.frying.name,description:f.frying.description,photos:[],active:true,resourceId:alternate.id,configurations:[c]},now);
 const held=await f.service.checkout(f.selection(f.fries,11),f.capability,"legacy-shared-worker",now,"synthetic-browser-capability-binding");await paid(f,held);await assert.rejects(f.service.checkout(f.selection(f.frying,12),f.capability,"legacy-different-pool",now,"synthetic-browser-capability-binding"),/capacity/);
 const calendar=await siteCalendar(f.repo,undefined,f.business.id,f.frying.id,"STOREFRONT",false,now);assert.equal(calendar.days.find(d=>d.date==="2026-11-24")!.slots.find(s=>s.startLocal==="2026-11-24T12:00")!.remaining,0);
});


test("shared intervals validate integer minutes and opening windows never bridge a closed lunch period",async()=>{
 const {hours}=await import("../lib/core/validation"),{eligibleSlots}=await import("../lib/core/availability"),opening={weekly:{2:[{start:540,end:720},{start:780,end:1080}]},exceptions:{},blocked:[]};
 for(const bad of [0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER,1441,"60"])assert.throws(()=>hours({...opening,startIntervalMinutes:bad}));for(const good of [1,60,1440])assert.equal(hours({...opening,startIntervalMinutes:good}).startIntervalMinutes,good);
 const c={mode:"SERVICE" as const,price:{kind:"FIXED" as const,cents:100},fulfillments:["STOREFRONT" as const],radiusMiles:0,durationMinutes:180,bufferBefore:0,bufferAfter:0,noticeMinutes:0},slots=eligibleSlots({id:"synthetic-business",timeZone:"America/Chicago",storefrontHours:opening},"synthetic-offering",c,{id:"synthetic-resource",businessId:"synthetic-business",name:"Worker",capacity:1,hours:{weekly:{},exceptions:{},blocked:[],startIntervalMinutes:60}},"STOREFRONT","2026-11-24",now,[]);
 assert.deepEqual(slots.map(s=>s.startLocal),["2026-11-24T09:00","2026-11-24T13:00","2026-11-24T14:00","2026-11-24T15:00"]);
});


test("simplified onboarding ignores stale available days and keeps independent service durations",async()=>{
 const {validateSetupStep,setupHours,setupConfiguration}=await import("../lib/domain/onboarding"),d=emptyOnboarding().draft;d.item.amount="10.00";d.serving=["VISIT"];d.schedule.days=[];d.schedule.sharedSettings=true;d.schedule.hours={weekly:{},exceptions:{},blocked:[],startIntervalMinutes:60};d.schedule.storefrontHours={weekly:{2:[{start:540,end:1080}]},exceptions:{},blocked:[]};d.additionalServices=[{key:"long",item:{...d.item,name:"Three-hour service",duration:"180",before:"30"},serving:["VISIT"]}];validateSetupStep(d,4);assert.deepEqual(setupHours(d).weekly,d.schedule.storefrontHours.weekly);const first=setupConfiguration(d),second=setupConfiguration({...d,...d.additionalServices[0]!});assert.equal(first.mode==="SERVICE"&&first.durationMinutes,60);assert.equal(second.mode==="SERVICE"&&second.durationMinutes,210);assert.equal(second.mode==="SERVICE"&&second.bufferBefore,0);assert.equal(d.additionalServices[0]!.item.before,"30");
});


test("cached business-local time parts stay immutable and distinguish zones and repeated UTC instants",async()=>{
 const {localParts,localInstant}=await import("../lib/core/time"),earlier=localInstant("2027-11-07T01:30","America/Chicago","EARLIER"),later=localInstant("2027-11-07T01:30","America/Chicago","LATER"),first=localParts(earlier,"America/Chicago");assert.equal(later-earlier,3600000);assert.equal(first.local,"2027-11-07T01:30");assert.equal(localParts(later,"America/Chicago").local,first.local);assert.equal(localParts(earlier,"UTC").local,"2027-11-07T06:30");assert.ok(Object.isFrozen(first));assert.throws(()=>Object.assign(first,{date:"tampered"}));assert.equal(localParts(earlier,"America/Chicago").date,"2027-11-07");
});


test("shared service editor displays total occupied duration and removes separate buffer controls",async()=>{
 const f=await fixture(),html=renderToStaticMarkup(createElement(OfferingForm,{business:{...f.business,schedulingResourceId:f.resource.id},resources:[f.resource],offering:f.offering,onSaved:()=>{}}));assert.match(html,/name="SERVICE-duration" value="90"/);assert.doesNotMatch(html,/name="SERVICE-before"|name="SERVICE-after"/);const c=f.offering.configurations[0]!;assert.equal(c.mode==="SERVICE"&&c.durationMinutes,60);assert.equal(c.mode==="SERVICE"&&c.bufferBefore,15);assert.equal(c.mode==="SERVICE"&&c.bufferAfter,15);
});
