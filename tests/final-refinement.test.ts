import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {remainingCapacity} from "../lib/core/remaining-capacity";
import {eligibleSlots} from "../lib/core/availability";
import {checkSchedule} from "../lib/core/time";
import {prohibitedLogoText} from "../lib/core/logo-screening";
import {MemoryRepository} from "../lib/core/repository";
import {modernAppointmentFixture} from "./appointment-fixtures";
import {adoptSimplifiedSchedule,saveOffering} from "../lib/core/business";
import {siteCalendar} from "../lib/core/site-calendar";
import type {Allocation,Hours,Resource,Selection,ModeConfig} from "../lib/core/model";
const now=new Date("2026-11-23T08:00:00Z"),start="2026-11-24T09:00:00.000Z",end="2026-11-24T11:00:00.000Z";
const h:Hours={weekly:Object.fromEntries(Array.from({length:7},(_,d)=>[d,[{start:0,end:1440}]])),exceptions:{},blocked:[],appointments:{version:1,noticeMinutes:0,weekly:Object.fromEntries(Array.from({length:7},(_,d)=>[d,{first:540,count:32,spacing:15}]))}};
const opening:Hours={weekly:Object.fromEntries(Array.from({length:7},(_,d)=>[d,[{start:540,end:1020}]])),exceptions:{},blocked:[]};
const c:Extract<ModeConfig,{mode:"SERVICE"}>={mode:"SERVICE",price:{kind:"FIXED",cents:5000},fulfillments:["MOBILE","STOREFRONT"],radiusMiles:20,durationMinutes:120,bufferBefore:0,bufferAfter:0,noticeMinutes:0};
const resource:Resource={id:"resource",businessId:"business",name:"Appointments",capacity:3,hours:h};
const selection=(time:string,fulfillment:"MOBILE"|"STOREFRONT"="STOREFRONT"):Selection=>({businessId:"business",offeringId:"service",mode:"SERVICE",fulfillment,quantity:1,partySize:1,startLocal:"2026-11-24T"+time,endLocal:"2026-11-24T"+String(Number(time.slice(0,2))+2).padStart(2,"0")+time.slice(2),ambiguity:"EARLIER",contact:{name:"Synthetic",phone:"+15125550123",address:"",notes:""},photos:[]});
const allocation=(left:string,right:string,status:Allocation["status"]="CONFIRMED"):Allocation=>({id:randomUUID(),businessId:"business",requestId:randomUUID(),resourceId:"resource",start:"2026-11-24T"+left+":00.000Z",end:"2026-11-24T"+right+":00.000Z",units:1,status,expiresAt:status==="HELD"?"2026-11-23T08:15:00.000Z":null});
test("remaining capacity uses peak overlap throughout duration, not matching start times",()=>{
 const existing=[allocation("09:00","10:00"),allocation("10:00","11:00"),allocation("09:30","10:30","HELD")];
 assert.equal(remainingCapacity(existing,{businessId:"business",resourceId:"resource",start,end},3,now),1);
 const expired=existing.map(a=>a.status==="HELD"?{...a,expiresAt:now.toISOString()}:a);assert.equal(remainingCapacity(expired,{businessId:"business",resourceId:"resource",start,end},3,now),2);
 assert.equal(remainingCapacity(existing.map(a=>({...a,status:"RELEASED"})),{businessId:"business",resourceId:"resource",start,end},3,now),3);
 assert.throws(()=>remainingCapacity(existing,{businessId:"other",resourceId:"resource",start,end},3,now),/scope/);
});
test("storefront boundaries, gaps, closed dates, and blocked intervals apply to the full service; mobile uses the same boundary",()=>{
 assert.doesNotThrow(()=>checkSchedule(selection("15:00"),c,h,"UTC",now,opening));
 assert.throws(()=>checkSchedule(selection("15:15"),c,h,"UTC",now,opening),/business hours/);
 assert.throws(()=>checkSchedule(selection("16:00","MOBILE"),c,h,"UTC",now,opening),/business hours/);
 assert.throws(()=>checkSchedule(selection("09:00"),c,h,"UTC",now,{...opening,exceptions:{"2026-11-24":[]}}),/business hours/);
 assert.throws(()=>checkSchedule(selection("11:00"),c,h,"UTC",now,{...opening,weekly:{2:[{start:540,end:720},{start:780,end:1020}]}}),/business hours/);
 const blocked={...opening,blocked:[{start:"2026-11-24T10:30:00Z",end:"2026-11-24T11:00:00Z"}]};assert.throws(()=>checkSchedule(selection("09:00"),c,h,"UTC",now,blocked),/business hours/);assert.throws(()=>checkSchedule(selection("09:00","MOBILE"),c,h,"UTC",now,blocked),/business hours/);
 const b={id:"business",timeZone:"UTC",storefrontHours:opening};const storefront=eligibleSlots(b,"service",c,resource,"STOREFRONT","2026-11-24",now,[]),mobile=eligibleSlots(b,"service",c,resource,"MOBILE","2026-11-24",now,[]);assert.equal(storefront.at(-1)!.startLocal,"2026-11-24T15:00");assert.deepEqual(mobile,storefront);
 const full=eligibleSlots(b,"service",c,{...resource,capacity:1},"STOREFRONT","2026-11-24",now,[allocation("09:30","10:00")],undefined,false,undefined,true);assert.equal(full.find(s=>s.startLocal.endsWith("09:00"))!.remaining,0);
});
test("contact patterns reject complete evidence while ordinary business names remain allowed",()=>{
 for(const text of ["512-555-0123","(512) 555 0123","hello@example.com","https://booking.example.xyz","example.com","123 Maple Street","Book online","Scan to book"])assert.equal(prohibitedLogoText(text),true,text);
 for(const text of ["Maple Street Studio","Route 66 Garden Care","Book House","Main Street Plumbing","Studio 123"])assert.equal(prohibitedLogoText(text),false,text);
});
test("server calendar counts concurrent holds, uses service-specific duration, and restores expired capacity",async()=>{
 const repo=new MemoryRepository(),f=await modernAppointmentFixture(repo,{kind:"FIXED",cents:5000}),cfg=f.offering.configurations[0]!;if(cfg.mode!=="SERVICE")throw Error();
 await saveOffering(repo,f.owner.token,f.business.id,f.offering.id,{name:f.offering.name,description:f.offering.description,photos:f.offering.photos,active:true,resourceId:f.offering.resourceId,configurations:[{...cfg,durationMinutes:120,bufferBefore:0,bufferAfter:0}]},now);
 const current=(await repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;await adoptSimplifiedSchedule(repo,f.owner.token,f.business.id,{revision:current.revision,confirmed:true,capacity:3,hours:h,storefrontHours:opening},now);
 const s={...selection("09:00"),businessId:f.business.id,offeringId:f.offering.id};const results=await Promise.allSettled(Array.from({length:4},()=>f.service.checkout(s,f.capability,randomUUID(),now,"synthetic-browser-capability-binding")));assert.equal(results.filter(r=>r.status==="fulfilled").length,3);assert.equal(results.filter(r=>r.status==="rejected").length,1);
 const calendar=await siteCalendar(repo,undefined,f.business.id,f.offering.id,"STOREFRONT",false,now),day=calendar.days.find(d=>d.date==="2026-11-24")!;assert.equal(day.slots.find(s=>s.startLocal.endsWith("09:15"))!.remaining,0);assert.equal(day.slots.at(-1)!.startLocal,"2026-11-24T15:00");
 const later=await siteCalendar(repo,undefined,f.business.id,f.offering.id,"STOREFRONT",false,new Date(now.getTime()+16*60000));assert.equal(later.days.find(d=>d.date==="2026-11-24")!.slots.find(s=>s.startLocal.endsWith("09:15"))!.remaining,3);
 const mobile=await siteCalendar(repo,undefined,f.business.id,f.offering.id,"MOBILE",false,now);assert.equal(mobile.days.find(d=>d.date==="2026-11-24")!.slots.at(-1)!.startLocal,"2026-11-24T15:00");
});
