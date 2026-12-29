import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {SERVICE_CATEGORIES,serviceCategory,serviceCategoryLabel} from "../lib/domain/service-categories";
import {ServiceTypeSelect} from "../components/core/ServiceTypeSelect";
import {TimeZoneSelect} from "../components/core/TimeZoneSelect";
import {readablePhone} from "../lib/domain/readable";
import {MemoryRepository} from "../lib/core/repository";
import {modernAppointmentFixture} from "./appointment-fixtures";
import {saveServiceCategory,directory,publishedSite,saveProfile,unpublish,readiness,autosave,publish} from "../lib/core/business";
import {saveServiceArea} from "../lib/core/geography-management";
import {localSandboxAllowed,validateConfiguration} from "../lib/core/configuration";
import {matchesService} from "../lib/core/discovery-contract";
import {input,paid,now} from "./provider-fixtures";
const fixture=()=>modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:12500});

test("service types use exactly 21 stable identifiers with required controlled inputs",()=>{
 assert.equal(SERVICE_CATEGORIES.length,21);assert.equal(new Set(SERVICE_CATEGORIES.map(value=>value.id)).size,21);
 for(const category of SERVICE_CATEGORIES){assert.equal(serviceCategory(category.id),category.id);assert.equal(serviceCategoryLabel(category.id),category.label);}
 for(const value of [undefined,"","Food & Catering","made-up",3])assert.throws(()=>serviceCategory(value),/service type/);
 const html=renderToStaticMarkup(createElement(ServiceTypeSelect,{value:""}));assert.match(html,/Service type/);assert.match(html,/required/);assert.equal((html.match(/<option/g)??[]).length,22);
});

test("category changes are owner-scoped, publication-safe, audited, and reflected in ZIP directory classification",async()=>{
 const f=await fixture(),before=(await publishedSite(f.repo,f.business.slug))!;
 await assert.rejects(saveServiceCategory(f.repo,undefined,f.business.id,"food",now));await assert.rejects(saveServiceCategory(f.repo,f.owner.token,"other-business","food",now));await assert.rejects(saveServiceCategory(f.repo,f.owner.token,f.business.id,"arbitrary",now));
 await saveServiceCategory(f.repo,f.owner.token,f.business.id,"food",now);
 const rows=await directory(f.repo,{zipOnly:true,text:"not-a-keyword-filter",mode:"",fulfillment:"",zip:"78701",now},f.geo);assert.equal(rows.length,1);assert.equal(rows[0]!.category,"food");assert.equal(rows[0]!.offerings[0]!.name,f.offering.name);assert.deepEqual((await publishedSite(f.repo,f.business.slug))!.content,before.content);
 assert.equal((await f.repo.transaction([],tx=>tx.find("audits",{businessId:f.business.id,action:"SERVICE_CATEGORY_CHANGED"}))).length,1);
});

test("ZIP-only directory includes covering mobile businesses once and excludes storefronts in another public ZIP",async()=>{
 assert.equal(matchesService("food",{name:"Bob's Burgers",category:"Local services"},{name:"Burger",description:"Made fresh"}),false);
 const f=await fixture(),anchor=await f.geo.zip("78701"),geocoder={zip:async()=>anchor,address:f.geo.address.bind(f.geo)},query={zipOnly:true,text:"food",mode:"",fulfillment:"",zip:"78702",now};
 const mobile=await directory(f.repo,query,geocoder);assert.equal(mobile.length,1);assert.deepEqual(mobile[0]!.offerings[0]!.fulfillments,["MOBILE"]);assert.equal(mobile[0]!.zip,"78701");
 await f.repo.transaction([],async tx=>{const offering=(await tx.get("offerings",f.offering.id))!;await tx.put("offerings",{...offering,configurations:offering.configurations.map(c=>({...c,fulfillments:["STOREFRONT"]}))});});
 assert.equal((await directory(f.repo,query,geocoder)).length,0);assert.equal((await directory(f.repo,{...query,zip:"78701"},geocoder)).length,1);
 await assert.rejects(directory(f.repo,{...query,zip:""},geocoder),/ZIP/);
});

test("explicit service-area changes recertify mobile limits atomically without changing confirmed booking or financial facts",async()=>{
 const f=await fixture(),booking=await f.service.checkout(input(f),f.capability,"service-area-integrity",now,"synthetic-browser-capability-binding");await paid(f,booking);
 const snapshot=()=>f.repo.transaction([],async tx=>({requests:await tx.find("requests",{}),allocations:await tx.find("allocations",{}),snapshots:await tx.find("snapshots",{}),events:await tx.find("events",{}),refunds:await tx.find("refunds",{})})),before=await snapshot(),business=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;
 await assert.rejects(saveServiceArea(f.repo,f.owner.token,business.id,{zip:"78701",maximumTravelMiles:20,revision:business.revision,confirmed:false},f.geo,now));
 await saveServiceArea(f.repo,f.owner.token,business.id,{zip:"78701",maximumTravelMiles:20,revision:business.revision,confirmed:true},f.geo,now);
 const changed=(await f.repo.transaction([],tx=>tx.get("businesses",business.id)))!,offering=(await f.repo.transaction([],tx=>tx.get("offerings",f.offering.id)))!;assert.equal(changed.maximumTravelMiles,20);assert.equal(offering.configurations[0]!.radiusMiles,20);assert.deepEqual(changed.publicGeography!.coverage,{});assert.notEqual(changed.publicGeography!.revision,business.publicGeography!.revision);assert.deepEqual(await snapshot(),before);
 await assert.rejects(saveServiceArea(f.repo,f.owner.token,business.id,{zip:"78701",maximumTravelMiles:30,revision:business.revision,confirmed:true},f.geo,now),/changed/);
 const otherZIP={zip:async()=>changed.publicGeography!.anchor,address:f.geo.address.bind(f.geo)};await assert.rejects(saveServiceArea(f.repo,f.owner.token,business.id,{zip:"78702",maximumTravelMiles:30,revision:changed.revision,confirmed:true},otherZIP,now),/storefront/);
 await saveServiceArea(f.repo,f.owner.token,business.id,{zip:"78701",maximumTravelMiles:30,revision:changed.revision,confirmed:true},f.geo,now);const increased=(await f.repo.transaction([],tx=>tx.get("businesses",business.id)))!;assert.equal(increased.maximumTravelMiles,30);assert.deepEqual(increased.publicGeography!.coverage,{});assert.equal((await f.repo.transaction([],tx=>tx.get("offerings",offering.id)))!.configurations[0]!.radiusMiles,30);assert.deepEqual(await snapshot(),before);
});

test("first-publication website lock survives unpublishing while business name and valid time zone remain editable",async()=>{
 const f=await fixture();await unpublish(f.repo,f.owner.token,f.business.id,now);const business=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!,fields=Object.fromEntries(["name","slug","category","description","email","phone","address","addressPublic","city","zip","latitude","longitude","timeZone","modes","directory"].map(key=>[key,business[key as keyof typeof business]]));
 await assert.rejects(saveProfile(f.repo,f.owner.token,{...fields,slug:"changed-after-publication"},now),/cannot be changed/);
 await saveProfile(f.repo,f.owner.token,{...fields,name:"Renamed workshop",timeZone:"America/Denver"},now);const saved=(await f.repo.transaction([],tx=>tx.get("businesses",business.id)))!;assert.equal(saved.slug,business.slug);assert.equal(saved.name,"Renamed workshop");assert.equal(saved.timeZone,"America/Denver");
 await assert.rejects(saveProfile(f.repo,f.owner.token,{...fields,category:"not-controlled"},now),/service type/);
 await f.repo.transaction([],async tx=>{const row=(await tx.get("businesses",business.id))!;await tx.put("businesses",{...row,category:"Historical category"});});assert.ok((await f.repo.transaction([],async tx=>readiness(tx,(await tx.get("businesses",business.id))!))).some(error=>error.includes("service type")));
});

test("human-readable time zone options retain IANA values and US phone presentation",()=>{
 const html=renderToStaticMarkup(createElement(TimeZoneSelect,{value:"America/Chicago"}));assert.match(html,/value="America\/Chicago"/);assert.match(html,/Chicago\)/);assert.match(html,/Central/);assert.match(html,/<select/);
 assert.equal(readablePhone("+12345678900"),"(234) 567-8900");assert.equal(readablePhone("+442079460000"),"+442079460000");
});

test("production geographic configuration cannot fall back to local synthetic providers",()=>{
 for(const origin of ["https://jobfray.com","https://bobsburgers.jobfray.com"]){assert.equal(localSandboxAllowed({JOBFRAY_SANDBOX:"1",JOBFRAY_LOCAL_TEST:"1",NODE_ENV:"production",JOBFRAY_PUBLIC_ORIGIN:origin}),false);assert.throws(()=>validateConfiguration({JOBFRAY_SANDBOX:"1",JOBFRAY_LOCAL_TEST:"1",NODE_ENV:"production",JOBFRAY_PUBLIC_ORIGIN:origin}),/Sandbox/);}
 assert.throws(()=>validateConfiguration({JOBFRAY_PRODUCTION_PROVIDERS:"1",JOBFRAY_DATABASE_ENABLED:"1",JOBFRAY_RELEASE_DB_VERIFIED:"1"}),/Missing or invalid/);
});

test("twentieth palette choices persist and publish through the repository contract",async()=>{
 const f=await fixture();const business=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;
 const theme={...business.draft.theme,page:19,components:19,trim:19,componentColor:"#58636F"};
 await autosave(f.repo,f.owner.token,business.id,business.revision,{...business.draft,theme},now);
 assert.deepEqual((await f.repo.transaction([],tx=>tx.get("businesses",business.id)))!.draft.theme,theme);
 await publish(f.repo,f.owner.token,business.id,now);
 assert.deepEqual((await publishedSite(f.repo,business.slug))!.content.theme,theme);
});
