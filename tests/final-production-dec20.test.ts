import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {MemoryRepository} from "../lib/core/repository";
import {modernAppointmentFixture} from "./appointment-fixtures";
import {input,paid,now} from "./provider-fixtures";
import {workerJobs,archiveJob} from "../lib/core/worker-dashboard";
import {Appointments} from "../lib/core/appointments";
import {deleteAccount} from "../lib/core/account-deletion";
import {BookingService} from "../lib/core/booking";
import {MockGeocoder} from "../lib/core/providers";
import {login,session,recover,register,consumeAccountToken,passwordHash} from "../lib/core/security";
import {saveProfile,saveOffering,adoptSimplifiedSchedule,publishedSite,directory,saveSimplifiedSchedule} from "../lib/core/business";
import {saveServiceArea} from "../lib/core/geography-management";
import {siteCalendar} from "../lib/core/site-calendar";
import {schedulePreview,offeringPreviewDraft} from "../lib/domain/schedule-preview";
import {emptyOnboarding} from "../lib/domain/onboarding";
import {durationMinutes} from "../lib/domain/duration";
import {prohibitedLogoText} from "../lib/core/logo-screening-engine.cjs";
import {SaveButton} from "../components/core/SaveState";
import {WeekdayButtons} from "../components/core/WeekdayButtons";
import {PublicationPanel} from "../components/core/PublicationPanel";
const fixture=()=>modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:12500});
const password="Synthetic secure password 42!";

test("confirmed bookings without an appointment operation have management controls in repository projections",async()=>{
 const f=await fixture(),r=await f.service.checkout(input(f),f.capability,"real-confirmed-controls",now,"synthetic-browser-capability-binding");await paid(f,r);
 assert.equal(await f.repo.transaction([],tx=>tx.get("operations","appointment:"+r.requestId)),null);
 const feed=await workerJobs(f.repo,f.owner.token,f.business.id,{},now);assert.equal(feed.items[0]!.appointment!.state,"CONFIRMED");
 await assert.rejects(archiveJob(f.repo,f.owner.token,f.business.id,r.requestId,0,now),/active appointment/);
 const later=new Date("2026-11-24T18:00Z");await new Appointments(f.repo,f.geo).worker(f.owner.token,f.business.id,r.requestId,"complete",{version:0},later);
 const history=await workerJobs(f.repo,f.owner.token,f.business.id,{view:"history"},later);assert.equal(history.items[0]!.appointment!.state,"COMPLETED");
 assert.equal((await workerJobs(f.repo,f.owner.token,f.business.id,{},later)).items.length,0);
 assert.equal((await f.repo.transaction([],tx=>tx.get("requests",r.requestId)))!.payment,"SUCCEEDED");
});

test("duration commits normalize excess minutes without interpreting prefixes or fractions",()=>{
 for(const [m,total] of [[60,60],[75,75],[90,90],[120,120]])assert.equal(durationMinutes("0",String(m),1440),total);
 assert.equal(durationMinutes("1","75",1440),135);assert.equal(durationMinutes("","",1440),0);
 for(const [h,m] of [["-1","0"],["0","1.5"],["x","75"],["0","1441"]])assert.throws(()=>durationMinutes(h!,m!,1440));
});

test("numerical usernames and legitimate logo numbers are distinct from standalone contact details",()=>{
 for(const s of ["user44172017835","Oak 2026","Studio 54","TeamA5125550123","Parts_44172017835","Chess Club 120"])assert.equal(prohibitedLogoText(s),false,s);
 for(const s of ["5125550123","512-555-0123","+1 (512) 555-0123","hello@example.com","https://example.com","123 Maple Street","Call us at 5125550123"])assert.equal(prohibitedLogoText(s),true,s);
});

test("save states and compact weekdays expose accessible states without visible checkboxes",()=>{
 for(const status of ["unchanged","saving","saved"] as const){const html=renderToStaticMarkup(createElement(SaveButton,{status}));assert.match(html,/disabled/);if(status==="saved")assert.match(html,/Saved!/);}
 assert.doesNotMatch(renderToStaticMarkup(createElement(SaveButton,{status:"modified"})),/disabled/);
 const html=renderToStaticMarkup(createElement(WeekdayButtons,{selected:[1,3],onToggle:()=>{}}));assert.equal((html.match(/<button/g)??[]).length,7);assert.equal((html.match(/aria-pressed="true"/g)??[]).length,2);assert.doesNotMatch(html,/<input/);
});

async function scheduled(){const f=await fixture(),c=f.offering.configurations[0]!;
 await saveOffering(f.repo,f.owner.token,f.business.id,f.offering.id,{name:f.offering.name,description:f.offering.description,photos:[],active:true,resourceId:f.resource.id,configurations:[{...c,bufferBefore:0,bufferAfter:0}]},now);
 const draft=emptyOnboarding().draft;draft.profile.timeZone="America/Chicago";draft.item={...draft.item,name:"Hourly service",amount:"125",duration:"60"};draft.serving=["VISIT"];
 draft.schedule.hours={weekly:{1:[{start:0,end:1440}],2:[{start:0,end:1440}]},exceptions:{},blocked:[],appointments:{version:1,noticeMinutes:0,weekly:{1:{first:540,count:8,spacing:60},2:{first:540,count:8,spacing:60}}}};
 draft.schedule.storefrontHours={weekly:{1:[{start:540,end:1020}],2:[{start:540,end:1020}]},exceptions:{},blocked:[]};
 const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;
 await adoptSimplifiedSchedule(f.repo,f.owner.token,b.id,{confirmed:true,revision:b.revision,capacity:1,hours:draft.schedule.hours,storefrontHours:draft.schedule.storefrontHours},now);
 return {f,draft};}

test("9-to-5 sixty-minute services and intervals generate eight starts through 4 PM in persisted customer and manager calendars",async()=>{
 const {f,draft}=await scheduled();assert.deepEqual(schedulePreview(draft,2,now),[540,600,660,720,780,840,900,960]);
 const publicCalendar=await siteCalendar(f.repo,undefined,f.business.id,f.offering.id,"STOREFRONT",false,now),manager=await siteCalendar(f.repo,f.owner.token,f.business.id,f.offering.id,"STOREFRONT",true,now);
 const day=publicCalendar.days.find(d=>d.date==="2026-11-24")!;assert.equal(day.slots.length,8);assert.equal(day.slots.at(-1)!.startLocal,"2026-11-24T16:00");assert.deepEqual(publicCalendar.days,manager.days);
 const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!,r=(await f.repo.transaction([],tx=>tx.get("resources",b.schedulingResourceId!)))!;assert.equal(r.hours.startIntervalMinutes,60);
 const shorter=structuredClone(draft);shorter.schedule.storefrontHours!.weekly[2]=[{start:540,end:900}];assert.equal(schedulePreview(shorter,2,now).length,6);
 const longer=structuredClone(draft);longer.item.duration="180";assert.equal(schedulePreview(longer,2,now).length,6);
 const limited=structuredClone(draft);limited.schedule.hours!.appointments!.weekly[2]!.count=4;assert.equal(schedulePreview(limited,2,now).length,8);
 const blocked=structuredClone(draft);blocked.schedule.hours!.exceptions["2026-11-24"]=[];assert.equal(schedulePreview(blocked,2,now).length,0);
 await saveSimplifiedSchedule(f.repo,f.owner.token,b.id,r.id,{capacity:1,hours:blocked.schedule.hours,storefrontHours:blocked.schedule.storefrontHours},now);
 assert.equal((await siteCalendar(f.repo,undefined,b.id,f.offering.id,"STOREFRONT",false,now)).days.find(d=>d.date==="2026-11-24")!.slots.length,0);
});

test("service area failure rolls back, successful changes survive reload and preserve public coverage",async()=>{
 const f=await fixture(),b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;
 await assert.rejects(saveServiceArea(f.repo,f.owner.token,b.id,{zip:"78701",revision:b.revision,maximumTravelMiles:0.1,confirmed:true},f.geo,now));
 assert.equal((await f.repo.transaction([],tx=>tx.get("businesses",b.id)))!.revision,b.revision);
 await saveServiceArea(f.repo,f.owner.token,b.id,{zip:"78701",revision:b.revision,maximumTravelMiles:30,confirmed:true},f.geo,now);
 const saved=(await f.repo.transaction([],tx=>tx.get("businesses",b.id)))!;assert.equal(saved.maximumTravelMiles,30);assert.equal((await directory(f.repo,{zipOnly:true,text:"",mode:"",fulfillment:"",zip:"78701",now},f.geo)).length,1);
 assert.equal((await f.repo.transaction([],tx=>tx.get("offerings",f.offering.id)))!.configurations[0]!.radiusMiles,30);
 assert.equal((await directory(f.repo,{zipOnly:true,text:"",mode:"",fulfillment:"",zip:"10001",now},f.geo)).length,0);
 const mobile={...input(f),fulfillment:"MOBILE" as const,contact:{...input(f).contact,address:"200 Customer Lane, Austin, TX 78701"}};
 const outside="900 Far Lane, Austin, TX 78701",farGeo=new MockGeocoder({[outside]:{latitude:40,longitude:-97.743},"78701":{latitude:30.271,longitude:-97.743}}),farService=new BookingService(f.repo,farGeo,f.payments,"synthetic-confirmation-signing-key-123456789");
 await assert.rejects(farService.checkout({...mobile,contact:{...mobile.contact,address:outside}},f.capability,"outside-saved-radius",now,"synthetic-browser-capability-binding"),/outside|radius|area|distance|serve/i);
 await f.service.checkout(mobile,f.capability,"inside-saved-radius",now,"synthetic-browser-capability-binding");

});

test("publication controls show only authoritative current or changed publication actions",async()=>{
 const f=await fixture(),b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;
 const render=(business:typeof b)=>renderToStaticMarkup(createElement(PublicationPanel,{business,url:"/b/fixture",onSaved:()=>{}}));
 assert.match(render(b),/Published!/);assert.doesNotMatch(render(b),/<button/);assert.doesNotMatch(render(b),/Check publication|Unpublish/);
 assert.match(render({...b,draft:{...b.draft,description:"Changed slogan"}}),/Published!/);assert.match(render({...b,status:"DRAFT"}),/Publish Website/);
});

test("account deletion requires owner password, revokes all sessions and retires site and slug without erasing history",async()=>{
 const f=await fixture();await assert.rejects(deleteAccount(f.repo,undefined,f.business.id,password,"DELETE",now));await assert.rejects(deleteAccount(f.repo,f.owner.token,f.business.id,"wrong","DELETE",now),/password/);await assert.rejects(deleteAccount(f.repo,f.owner.token,f.business.id,password,"no",now),/DELETE/);
 const extra=await login(f.repo,"owner@example.test",password,now);await recover(f.repo,"owner@example.test",now);
 await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);
 assert.equal(await publishedSite(f.repo,f.business.slug),null);assert.equal((await directory(f.repo,{zipOnly:true,text:"",mode:"",fulfillment:"",zip:"78701",now},f.geo)).length,0);
 for(const token of [f.owner.token,extra.token])await assert.rejects(f.repo.transaction([],tx=>session(tx,token,now)));
 await assert.rejects(login(f.repo,"owner@example.test",password,now));assert.ok((await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!.slug);
 assert.ok((await f.repo.transaction([],tx=>tx.find("audits",{businessId:f.business.id,action:"ACCOUNT_DELETED"}))).length);
 const mails=await f.repo.transaction([],tx=>tx.count("outbox",{kind:"RESET_PASSWORD"}));await recover(f.repo,"owner@example.test",now);assert.equal(await f.repo.transaction([],tx=>tx.count("outbox",{kind:"RESET_PASSWORD"})),mails);
});

test("account closure cancels confirmed appointments and preserves immutable financial facts",async()=>{
 const f=await fixture(),r=await f.service.checkout(input(f),f.capability,"deletion-obligation",now,"synthetic-browser-capability-binding");await paid(f,r);
 const before=await f.repo.transaction([],async tx=>({requests:await tx.find("requests",{businessId:f.business.id}),snapshots:await tx.find("snapshots",{businessId:f.business.id}),events:await tx.find("events",{businessId:f.business.id})}));
 await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);
 const after=await f.repo.transaction([],async tx=>({requests:await tx.find("requests",{businessId:f.business.id}),snapshots:await tx.find("snapshots",{businessId:f.business.id}),events:await tx.find("events",{businessId:f.business.id})}));assert.deepEqual(after.snapshots,before.snapshots);assert.deepEqual(after.events,before.events);assert.equal(after.requests[0]!.payment,"REFUND_REQUIRED");
});


test("permanently retired subdomains cannot be registered by another verified owner",async()=>{
 const f=await fixture();await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);
 await register(f.repo,{email:"second@example.test",password},now);const raw=await f.repo.transaction([],async tx=>(await tx.find("outbox",{destination:"second@example.test",kind:"VERIFY_EMAIL"}))[0]!.body);await consumeAccountToken(f.repo,raw,"VERIFY_EMAIL",null,now);const other=await login(f.repo,"second@example.test",password,now);await assert.rejects(deleteAccount(f.repo,other.token,f.business.id,password,"DELETE",now),/not found/);
 const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;
 await assert.rejects(saveProfile(f.repo,other.token,{name:"Other business",slug:b.slug,category:"other",description:"",email:"second@example.test",phone:b.phone,address:b.address,addressPublic:false,city:b.city,zip:b.zip,latitude:b.latitude,longitude:b.longitude,timeZone:b.timeZone,modes:["SERVICE"],directory:true},now),/address|slug|taken|already|available/i);
});

test("refund-required cancellation permits closure without changing the refund ledger",async()=>{
 const f=await fixture(),r=await f.service.checkout(input(f),f.capability,"delete-refund-pending",now,"synthetic-browser-capability-binding");await paid(f,r);
 await new Appointments(f.repo,f.geo).worker(f.owner.token,f.business.id,r.requestId,"cancel",{version:0},now);
 const before=await f.repo.transaction([],tx=>tx.find("refunds",{businessId:f.business.id}));assert.equal(before[0]!.state,"REQUIRED");
 await deleteAccount(f.repo,f.owner.token,f.business.id,password,"DELETE",now);assert.deepEqual(await f.repo.transaction([],tx=>tx.find("refunds",{businessId:f.business.id})),before);
});

test("last 4 PM slot respects shared capacity and a 5 PM finish rather than bypassing business hours",async()=>{
 const {f}=await scheduled(),selection={...input(f),startLocal:"2026-11-24T16:00",endLocal:"2026-11-24T17:00"};
 const booked=await f.service.checkout(selection,f.capability,"last-four-pm",now,"synthetic-browser-capability-binding");await paid(f,booked);
 const day=(await siteCalendar(f.repo,undefined,f.business.id,f.offering.id,"STOREFRONT",false,now)).days.find(d=>d.date==="2026-11-24")!;assert.equal(day.slots.length,8);assert.equal(day.slots.at(-1)!.remaining,0);
 await assert.rejects(f.service.checkout(selection,f.capability,"competing-four-pm",now,"synthetic-browser-capability-binding"),/capacity|available/);
 await assert.rejects(f.service.checkout({...selection,startLocal:"2026-11-24T17:00",endLocal:"2026-11-24T18:00"},f.capability,"after-close",now,"synthetic-browser-capability-binding"));
});


test("editing service duration refreshes manager previews without resetting unsaved appointment settings",async()=>{
 const {f,draft}=await scheduled(),stale=structuredClone(draft);stale.item.duration="180";
 assert.equal(schedulePreview(stale,2,now).length,6);
 const current=await f.repo.transaction([],tx=>tx.find("offerings",{businessId:f.business.id}));
 const refreshed=offeringPreviewDraft(stale,current);assert.equal(schedulePreview(refreshed,2,now).length,8);assert.deepEqual(refreshed.schedule,stale.schedule);
 stale.schedule.hours!.appointments!.weekly[2]!.count=7;
 assert.equal(schedulePreview(offeringPreviewDraft(stale,current),2,now).length,8);
});


test("account deletion reauthentication preserves exact password whitespace",async()=>{
 const f=await fixture(),exact=" Synthetic exact password 42! ";const encoded=await passwordHash(exact);
 await f.repo.transaction([],async tx=>{const account=(await tx.find("accounts",{email:"owner@example.test"}))[0]!;await tx.put("accounts",{...account,passwordHash:encoded});});
 await assert.rejects(deleteAccount(f.repo,f.owner.token,f.business.id,exact.trim(),"DELETE",now),/password/);
 await deleteAccount(f.repo,f.owner.token,f.business.id,exact,"DELETE",now);
 assert.equal(await publishedSite(f.repo,f.business.slug),null);
});
