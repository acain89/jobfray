import { confirmFixtureGeography } from "./public-geography-fixture";
import test from "node:test";
import assert from "node:assert/strict";
import { MemoryRepository } from "../lib/core/repository";
import { register, consumeAccountToken, login, rateLimit } from "../lib/core/security";
import { readOnboarding, upgradeOnboarding, saveOnboarding, prepareOnboarding, finishOnboarding, slugAvailability } from "../lib/core/onboarding";
import { emptyOnboarding, onboardingDraft, onboardingRecord, setupConfiguration, setupHours, serveOptions, legacyEmptyOnboarding, chooseServicePricing } from "../lib/domain/onboarding";
import type { OnboardingDraft } from "../lib/domain/onboarding";
import { DECLARATION_CHOICES } from "../lib/domain/declarations";
import type { BusinessMode } from "../lib/core/model";
import { MockGeocoder } from "../lib/core/providers";
import { autosave, publish, workspace, saveWorkerDetails, publishedSite } from "../lib/core/business";
import { storedDocument } from "../lib/core/documents";
import {validateOnboardingLocation,locationRateOperation} from "../lib/core/onboarding-location";
import {LocationError} from "../lib/domain/location";

const now = new Date("2026-11-27T12:00:00Z"), password = "Synthetic onboarding password 42!";
async function owner(repo = new MemoryRepository(), email = "setup@example.test", entry: "start" | "online" | "grow" = "start") {
  await register(repo, { email, password, entry }, now);
  const token = await repo.transaction([], async tx => (await tx.find("outbox", { destination: email, kind: "VERIFY_EMAIL" }))[0]!.body);
  await consumeAccountToken(repo, token, "VERIFY_EMAIL", null, now);
  const auth = await login(repo, email, password, now);
  return { repo, token: auth.token, email };
}
function details(mode: BusinessMode = "SERVICE", slug = "setup-business"): OnboardingDraft {
  const d = emptyOnboarding("start").draft; d.workerName="Synthetic worker";d.declarations={licensed:"NO",insured:"NOT_APPLICABLE"};
  d.profile = { name: "Synthetic workshop", slug, category: "Local work", description: "A synthetic business for isolated acceptance", email: "public@example.test", phone: "+15125550123", address: "100 Test Lane, Austin, TX 78701", city: "Austin", zip: "78701", timeZone: "America/Chicago", addressPublic: false, directory: true };
  d.item = { ...d.item, mode, name: "First offering", description: "Synthetic offering description", amount: "12.34", priceKind: mode === "RENTAL" ? "HOURLY" : mode === "QUOTE" ? "VARIABLE" : "FIXED" };
  d.serving = mode === "RENTAL" ? ["DELIVERY", "PICKUP"] : ["VISIT", "TRAVEL"];
  d.schedule.storefrontHours={weekly:{"1":[{start:540,end:1020}]},exceptions:{},blocked:[]};
  return d;
}
test("location is validated on its step and reused for unrelated availability edits",async()=>{
 const f=await owner(),d=details(),mock=new MockGeocoder();d.step=2;let addresses=0,zips=0;
 const geocoder={address:async(address:string,context?:{city:string;zip:string})=>{addresses++;assert.deepEqual(context,{city:"Austin",zip:"78701"});return mock.address(address);},zip:async(zip:string)=>{zips++;return mock.zip(zip);}};
 const saved=await saveOnboarding(f.repo,f.token,{revision:0,draft:d},now),validated=await validateOnboardingLocation(f.repo,f.token,saved.revision,geocoder,now);
 assert.equal(validated.draft.step,3);assert.ok(validated.locationValidation);assert.equal(addresses,1);assert.equal(zips,1);
 const next=await saveOnboarding(f.repo,f.token,{revision:validated.revision,draft:{...validated.draft,step:4}},now);
 const first=await prepareOnboarding(f.repo,f.token,next.revision,geocoder,now);
 const edit=await saveOnboarding(f.repo,f.token,{revision:first.progress.revision,draft:{...first.progress.draft,step:4,schedule:{...first.progress.draft.schedule,capacity:"2"}}},now);
 await prepareOnboarding(f.repo,f.token,edit.revision,geocoder,now);assert.equal(addresses,1);assert.equal(zips,1);
 const current=await readOnboarding(f.repo,f.token,now);assert.equal(current.progress.locationValidation?.fingerprint,validated.locationValidation?.fingerprint);
});
test("failed location validation preserves the saved draft and identifies Step 3",async()=>{
 const f=await owner(),d=details();d.step=4;const saved=await saveOnboarding(f.repo,f.token,{revision:0,draft:d},now);
 const geocoder={address:async()=>{throw new LocationError("LOCATION_AMBIGUOUS","More than one service address matched.");},zip:async()=>{throw Error("must not reach ZIP after an address failure");}};
 await assert.rejects(prepareOnboarding(f.repo,f.token,saved.revision,geocoder,now),/Step 3: More than one/);
 const resumed=await readOnboarding(f.repo,f.token,now);assert.deepEqual(resumed.progress.draft,d);assert.equal(resumed.progress.revision,saved.revision);assert.equal(resumed.business,null);
 await assert.rejects(saveOnboarding(f.repo,f.token,{revision:saved.revision,draft:d,locationValidation:{}},now));
});
test("changed location inputs invalidate only that owner's saved location facts",async()=>{
 const f=await owner(),d=details();d.step=2;let calls=0;const mock=new MockGeocoder(),geocoder={address:async(address:string)=>{calls++;return mock.address(address);},zip:(zip:string)=>mock.zip(zip)};
 await saveOnboarding(f.repo,f.token,{revision:0,draft:d},now);const first=await validateOnboardingLocation(f.repo,f.token,1,geocoder,now);
 const changed=await saveOnboarding(f.repo,f.token,{revision:first.revision,draft:{...first.draft,profile:{...first.draft.profile,city:"Austin suburbs"},step:2}},now);
 const second=await validateOnboardingLocation(f.repo,f.token,changed.revision,geocoder,now);assert.equal(calls,2);assert.notEqual(first.locationValidation?.fingerprint,second.locationValidation?.fingerprint);
 const other=await owner(f.repo,"other-location@example.test");await saveOnboarding(f.repo,other.token,{revision:0,draft:d},now);await validateOnboardingLocation(f.repo,other.token,1,geocoder,now);assert.equal(calls,3);
});
test("historical prepared businesses need one contextual validation before reuse",async()=>{
 const f=await prepared();await f.repo.transaction([],async tx=>{const a=(await tx.find("accounts",{email:f.email}))[0]!;delete a.onboarding!.locationValidation;await tx.put("accounts",a);});
 const current=await readOnboarding(f.repo,f.token,now),saved=await saveOnboarding(f.repo,f.token,{revision:current.progress.revision,draft:{...current.progress.draft,step:4}},now);
 let calls=0;const mock=new MockGeocoder(),geo={address:async(address:string)=>{calls++;return mock.address(address);},zip:(zip:string)=>mock.zip(zip)};
 await prepareOnboarding(f.repo,f.token,saved.revision,geo,now);assert.equal(calls,1);
});
test("invalid provider coordinates cannot poison a resumable private draft",async()=>{
 const f=await owner(),d=details();d.step=2;const saved=await saveOnboarding(f.repo,f.token,{revision:0,draft:d},now);
 const geo={address:async()=>({latitude:NaN,longitude:0}),zip:async()=>({latitude:30,longitude:-97})};
 await assert.rejects(validateOnboardingLocation(f.repo,f.token,saved.revision,geo,now),/Step 3:.*invalid coordinates/);
 const resumed=await readOnboarding(f.repo,f.token,now);assert.deepEqual(resumed.progress.draft,d);assert.equal(resumed.progress.locationValidation,undefined);assert.equal(resumed.progress.revision,saved.revision);
});
async function prepared(mode: BusinessMode = "SERVICE") {
  const f = await owner();
  const saved = await saveOnboarding(f.repo, f.token, { revision: 0, draft: details(mode) }, now);
  return { ...f, ...(await prepareOnboarding(f.repo, f.token, saved.revision, new MockGeocoder(), now)) };
}
for (const entry of ["start", "online", "grow"] as const) test(`registration ${entry} survives verification and a fresh login`, async () => {
  const f = await owner(undefined, `${entry}@example.test`, entry);
  assert.equal((await readOnboarding(f.repo, f.token, now)).progress.draft.entry, entry);
  const second = await login(f.repo, f.email, password, now);
  assert.equal((await readOnboarding(f.repo, second.token, now)).progress.draft.entry, entry);
  await register(f.repo, { email: f.email, password: "Other synthetic password 42!", entry: "grow" }, now);
  assert.equal((await readOnboarding(f.repo, second.token, now)).progress.draft.entry, entry);
});
test("superseded registration cannot bind earlier credentials or context to verified ownership", async () => {
  const repo = new MemoryRepository(), email = "replaced@example.test";
  await register(repo, { email, password, entry: "start" }, now);
  const first = await repo.transaction([], async tx => (await tx.find("outbox", { kind: "VERIFY_EMAIL" }))[0]!.body);
  const replacement = "Replacement synthetic password 42!";
  await register(repo, { email, password: replacement, entry: "online" }, now);
  const second = await repo.transaction([], async tx => (await tx.find("outbox", { kind: "VERIFY_EMAIL" })).find(row => row.body !== first)!.body);
  await assert.rejects(consumeAccountToken(repo, first, "VERIFY_EMAIL", null, now));
  await consumeAccountToken(repo, second, "VERIFY_EMAIL", null, now);
  await assert.rejects(login(repo, email, password, now));
  const auth = await login(repo, email, replacement, now);
  assert.equal((await readOnboarding(repo, auth.token, now)).progress.draft.entry, "online");
});
test("partial answers persist privately and resume after a new session", async () => {
  const f = await owner(), d = emptyOnboarding("start").draft;
  d.profile.name = "Partly typed "; d.profile.address = "Private incomplete home"; d.step = 2;
  await saveOnboarding(f.repo, f.token, { revision: 0, draft: d }, now);
  const auth = await login(f.repo, f.email, password, now), result = await readOnboarding(f.repo, auth.token, now);
  assert.deepEqual(result.progress.draft, d); assert.equal(result.progress.completedAt, null); assert.equal(result.business, null);
  assert.equal((await workspace(f.repo, auth.token, now)).account.onboarding?.draft.profile.name, "Partly typed ");
});
test("competing autosaves are compare-and-swap protected", async () => {
  const f = await owner(); const d = details();
  const results = await Promise.allSettled([saveOnboarding(f.repo, f.token, { revision: 0, draft: d }, now), saveOnboarding(f.repo, f.token, { revision: 0, draft: { ...d, step: 1 } }, now)]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal((await readOnboarding(f.repo, f.token, now)).progress.revision, 1);
});
test("partial draft contract rejects unknown keys, unsupported methods and oversized data", () => {
  const d = details(); assert.deepEqual(onboardingDraft(d), d);
  for (const invalid of [{ ...d, serving: ["REMOTE"] }, { ...d, serving: ["SHIPPING"] }, { ...d, serving: ["VISIT", "VISIT"] }, { ...d, profile: { ...d.profile, description: "x".repeat(2001) } }, { ...d, businessId: "someone-else" }, { ...d, entry: "admin" }]) assert.throws(() => onboardingDraft(invalid));
  assert.throws(() => onboardingRecord({ ...emptyOnboarding(), completedAt: "invalid" }));
  for(const key of ["__proto__","constructor","prototype"])assert.throws(()=>onboardingDraft({...d,additionalServices:[{key,item:d.item,serving:d.serving}]}));
});
for (const mode of ["SERVICE", "RENTAL", "QUOTE", "RESERVATION"] as const) test(`${mode} uses existing offering and fulfillment contracts`, async () => {
  const d = details(mode);
  if(mode!=="SERVICE"){assert.throws(()=>setupConfiguration(d),/services/);await assert.rejects(prepared(mode),/services/);assert.equal(onboardingDraft(d).item.mode,mode);return;}
  const config = setupConfiguration(d);
  assert.equal(config.mode, mode); assert.deepEqual([...config.fulfillments].sort(), ["MOBILE", "STOREFRONT"]);
  assert.equal(config.radiusMiles, 10);
  if ("cents" in config.price) assert.equal(config.price.cents, 1234);
  const f = await prepared(mode); assert.equal(f.business.status, "DRAFT"); assert.equal(f.progress.completedAt, null);
  const read = await readOnboarding(f.repo, f.token, now); assert.equal(read.offerings.length, 1); assert.equal(read.offerings[0]!.configurations[0]!.mode, mode);
  const resources = await f.repo.transaction([], tx => tx.find("resources", {})); assert.equal(resources.length, 1);
  assert.deepEqual(serveOptions(mode).map(o => o.value), ["VISIT", "TRAVEL"]);
});
test("only relevant radius, pricing and calendar values are accepted", () => {
  const d = details(); d.serving = ["VISIT"]; d.item.radius = "not relevant"; assert.equal(setupConfiguration(d).radiusMiles, 0);
  d.serving = ["TRAVEL"]; assert.throws(() => setupConfiguration(d)); d.item.radius = "5";
  d.item.amount = "12.345"; assert.throws(() => setupConfiguration(d)); d.item.priceKind = "QUOTE_REQUIRED"; assert.equal(setupConfiguration(d).price.kind, "QUOTE_REQUIRED");
  d.schedule.close = "08:00"; assert.throws(() => setupHours(d)); d.schedule.close = "17:00"; d.schedule.days = []; assert.throws(() => setupHours(d));
  d.serving = ["PICKUP"]; assert.throws(() => setupConfiguration(d));
});
test("mobile base address stays private even if a client submits public=true", async () => {
  const f = await owner(), d = details(); d.serving = ["TRAVEL"]; d.profile.addressPublic = true;
  await saveOnboarding(f.repo, f.token, { revision: 0, draft: d }, now);
  assert.equal((await prepareOnboarding(f.repo, f.token, 1, new MockGeocoder(), now)).business.addressPublic, false);
});
test("storefront operating address stays private in simplified onboarding", async () => {
  const f = await prepared(); assert.equal(f.business.addressPublic, false);
  const d = f.progress.draft; d.profile.addressPublic = true;
  await saveOnboarding(f.repo, f.token, { revision: f.progress.revision, draft: d }, now);
  assert.equal((await prepareOnboarding(f.repo, f.token, f.progress.revision + 1, new MockGeocoder(), now)).business.addressPublic, false);
});
test("concurrent preparation cannot duplicate business, offering or resource", async () => {
  const f = await owner(); await saveOnboarding(f.repo, f.token, { revision: 0, draft: details() }, now);
  const outcomes = await Promise.allSettled(Array.from({ length: 4 }, () => prepareOnboarding(f.repo, f.token, 1, new MockGeocoder(), now)));
  assert.equal(outcomes.filter(r => r.status === "fulfilled").length, 1);
  for (const table of ["businesses", "offerings", "resources"] as const) assert.equal(await f.repo.transaction([], tx => tx.count(table, {})), 1);
  const { progress } = await readOnboarding(f.repo, f.token, now);
  const saved = await saveOnboarding(f.repo, f.token, { revision: progress.revision, draft: progress.draft }, now);
  await prepareOnboarding(f.repo, f.token, saved.revision, new MockGeocoder(), now);
  for (const table of ["businesses", "offerings", "resources"] as const) assert.equal(await f.repo.transaction([], tx => tx.count(table, {})), 1);
});
test("invalid preparation and geocoding failure leave no partial business", async () => {
  const f = await owner(), d = details(); d.schedule.capacity = "0";
  await saveOnboarding(f.repo, f.token, { revision: 0, draft: d }, now);
  await assert.rejects(prepareOnboarding(f.repo, f.token, 1, new MockGeocoder(), now));
  d.schedule.capacity = "1"; await saveOnboarding(f.repo, f.token, { revision: 1, draft: d }, now);
  await assert.rejects(prepareOnboarding(f.repo, f.token, 2, { address: async () => { throw Error("Synthetic geocoder unavailable"); }, zip: async () => ({ latitude: 30, longitude: -97 }) }, now));
  for (const table of ["businesses", "offerings", "resources"] as const) assert.equal(await f.repo.transaction([], tx => tx.count(table, {})), 0);
});
test("cross-business resource tampering fails atomically and read access stays scoped", async () => {
  const a = await prepared(), b = await owner(a.repo, "second@example.test");
  const d = details("SERVICE", "second-business"); await saveOnboarding(b.repo, b.token, { revision: 0, draft: d }, now);
  const own = await prepareOnboarding(b.repo, b.token, 1, new MockGeocoder(), now);
  await b.repo.transaction([], async tx => { const account = (await tx.find("accounts", { email: b.email }))[0]!; account.onboarding = { ...own.progress, resourceId: a.progress.resourceId }; await tx.put("accounts", account); });
  await assert.rejects(prepareOnboarding(b.repo, b.token, own.progress.revision, new MockGeocoder(), now), /Record not found/);
  assert.equal((await readOnboarding(a.repo, a.token, now)).business!.slug, "setup-business");
  assert.equal((await readOnboarding(b.repo, b.token, now)).business!.slug, "second-business");
  assert.equal((await slugAvailability(b.repo, b.token, "setup-business", now)).available, false);
  await assert.rejects(readOnboarding(b.repo, undefined, now));
});
test("setup cannot complete before publication, while suspended, or with unsaved published content", async () => {
  const f = await prepared(); await assert.rejects(finishOnboarding(f.repo, f.token, now));
  await confirmFixtureGeography(f.repo,f.token,f.business.id,now);await publish(f.repo, f.token, f.business.id, now); await finishOnboarding(f.repo, f.token, now); await finishOnboarding(f.repo, f.token, now);
  const done = await readOnboarding(f.repo, f.token, now); assert.equal(done.progress.completedAt, now.toISOString());
  await assert.rejects(saveOnboarding(f.repo, f.token, { revision: done.progress.revision, draft: done.progress.draft }, now));
  const business = done.business!; await autosave(f.repo, f.token, business.id, business.revision, { ...business.draft, headline: "Changed saved draft" }, now);
  await assert.rejects(finishOnboarding(f.repo, f.token, now));
  await f.repo.transaction([], async tx => { const row = (await tx.get("businesses", business.id))!; row.status = "SUSPENDED"; await tx.put("businesses", row); });
  await assert.rejects(finishOnboarding(f.repo, f.token, now));
});
test("legacy account documents remain valid without progress; malformed progress fails closed", async () => {
  const f = await owner(); const account = await f.repo.transaction([], async tx => (await tx.find("accounts", { email: f.email }))[0]!);
  delete account.onboarding; assert.equal(storedDocument("accounts", account).onboarding, undefined);
  assert.throws(() => storedDocument("accounts", { ...account, onboarding: { version: 99 } }));
  await assert.rejects(saveOnboarding(f.repo, f.token, { revision: 0, draft: { ...emptyOnboarding().draft, step: 5 } }, now));
});


for(const licensed of DECLARATION_CHOICES)for(const insured of DECLARATION_CHOICES)test(`independent self-reported declarations: ${licensed}/${insured}`,async()=>{
 const f=await owner(),d=details();d.declarations={licensed,insured};d.step=4;
 const saved=await saveOnboarding(f.repo,f.token,{revision:0,draft:d},now);assert.equal(saved.declarationConfirmations?.licensed.confirmedAt,now.toISOString());
 const prepared=await prepareOnboarding(f.repo,f.token,saved.revision,new MockGeocoder(),now);
 assert.equal(prepared.business.declarations!.licensed.answer,licensed);assert.equal(prepared.business.declarations!.insured.answer,insured);
 await confirmFixtureGeography(f.repo,f.token,prepared.business.id,now);await publish(f.repo,f.token,prepared.business.id,now);const site=await publishedSite(f.repo,prepared.business.slug);assert.deepEqual(site!.selfReported,{licensed:licensed==="YES",insured:insured==="YES"});
 const json=JSON.stringify(site);assert.ok(!json.includes(d.workerName!));assert.ok(!json.includes(d.profile.email));assert.ok(!json.includes(d.profile.phone));assert.ok(!json.includes(d.profile.address));assert.equal(site!.address,null);
});
for(const serving of [["TRAVEL"],["VISIT"],["TRAVEL","VISIT"]] as const)for(const price of ["FIXED","ESTIMATED","QUOTE_REQUIRED"] as const)test(`${serving.join("+")} ${price} retains service and private location contracts`,async()=>{
 const f=await owner(),d=details();d.serving=[...serving];d.item.priceKind=price;d.item.maximumAmount="30.00";d.profile.addressPublic=true;
 const extra={key:"second",item:{...d.item,name:"Second service"},serving:[...serving]};d.additionalServices=[extra];await saveOnboarding(f.repo,f.token,{revision:0,draft:d},now);
 const prepared=await prepareOnboarding(f.repo,f.token,1,new MockGeocoder(),now);const items=await f.repo.transaction([],tx=>tx.find("offerings",{}));assert.equal(items.length,2);assert.ok(items.every(o=>o.resourceId===prepared.progress.resourceId));assert.equal(prepared.business.addressPublic,false);assert.ok(items.every(o=>o.configurations[0]!.price.kind===price));
});
test("declarations default unanswered, timestamps are server-owned and edits preserve the other declaration",async()=>{
 assert.deepEqual(emptyOnboarding().draft.declarations,{licensed:null,insured:null});const f=await prepared();
 const first=f.business.declarations!,later=new Date(now.getTime()+60000);const updated=await saveWorkerDetails(f.repo,f.token,f.business.id,{workerName:"Private updated name",licensed:"YES",insured:first.insured.answer},later);
 assert.equal(updated.declarations.licensed.confirmedAt,later.toISOString());assert.deepEqual(updated.declarations.insured,first.insured);
 for(const bad of [{workerName:"X",licensed:"YES",insured:"NO",confirmedAt:now.toISOString()},{workerName:"X",licensed:"YES",insured:"NO",verified:true},{workerName:"X",licensed:null,insured:"NO"}])await assert.rejects(saveWorkerDetails(f.repo,f.token,f.business.id,bad,later));
 const other=await owner(f.repo,"other-declaration@example.test");await assert.rejects(saveWorkerDetails(f.repo,other.token,f.business.id,{workerName:"Intruder",licensed:"YES",insured:"YES"},later),/Forbidden|not found/i);
 assert.deepEqual((await readOnboarding(f.repo,f.token,now)).business!.declarations,updated.declarations);
 const patch=await saveWorkerDetails(f.repo,f.token,f.business.id,{insured:"YES"},new Date(later.getTime()+60000));assert.deepEqual(patch.declarations.licensed,updated.declarations.licensed);assert.equal(patch.declarations.insured.answer,"YES");
});
test("historical drafts are read unchanged and upgraded explicitly with original answers preserved",async()=>{
 const f=await owner(),old=legacyEmptyOnboarding("grow");old.draft.item.mode="RENTAL";old.draft.item.priceKind="DAILY";old.draft.item.name="Historical item";old.draft.step=6;
 await f.repo.transaction([],async tx=>{const a=(await tx.find("accounts",{email:f.email}))[0]!;a.onboarding=old;await tx.put("accounts",a);});
 assert.deepEqual((await readOnboarding(f.repo,f.token,now)).progress,old);await assert.rejects(prepareOnboarding(f.repo,f.token,0,new MockGeocoder(),now),/simplified/);
 const upgraded=await upgradeOnboarding(f.repo,f.token,0,now);
 const explicit=chooseServicePricing({key:"primary",item:old.draft.item,serving:["DELIVERY","PICKUP"]},"FIXED");assert.equal(explicit.item.mode,"SERVICE");assert.deepEqual(explicit.serving,[]);assert.deepEqual(upgraded.legacyDraft,old.draft);assert.equal(upgraded.draft.item.mode,"RENTAL");assert.equal(upgraded.draft.flowVersion,2);await assert.rejects(saveOnboarding(f.repo,f.token,{revision:upgraded.revision,draft:old.draft},now),/downgraded/);
});
test("incomplete declarations and stale prepared answers cannot publish or complete onboarding",async()=>{
 const f=await owner(),d=details();d.declarations={licensed:null,insured:"NO"};await saveOnboarding(f.repo,f.token,{revision:0,draft:d},now);await assert.rejects(prepareOnboarding(f.repo,f.token,1,new MockGeocoder(),now));assert.equal(await f.repo.transaction([],tx=>tx.count("businesses",{})),0);
 const ready=await prepared();const changed={...ready.progress.draft,item:{...ready.progress.draft.item,amount:"99.00"}};await saveOnboarding(ready.repo,ready.token,{revision:ready.progress.revision,draft:changed},now);await assert.rejects(publish(ready.repo,ready.token,ready.business.id,now),/latest saved/);await assert.rejects(finishOnboarding(ready.repo,ready.token,now),/saved setup/);
});
test("exceptions, blocked time, per-service buffers and removed services preserve existing records",async()=>{
 const f=await owner(),d=details();d.schedule.capacity="3";d.schedule.hours={weekly:{"1":[{start:600,end:900}],"2":[{start:660,end:1020}]},exceptions:{"2026-12-01":[]},blocked:[{start:"2026-11-30T16:00:00.000Z",end:"2026-11-30T17:00:00.000Z"}]};d.item.before="15";d.item.after="30";d.additionalServices=[{key:"extra",item:{...d.item,name:"Extra"},serving:["VISIT"]}];await saveOnboarding(f.repo,f.token,{revision:0,draft:d},now);const first=await prepareOnboarding(f.repo,f.token,1,new MockGeocoder(),now);
 const resource=(await f.repo.transaction([],tx=>tx.get("resources",first.progress.resourceId!)))!;assert.deepEqual(resource.hours,d.schedule.hours);assert.equal(resource.capacity,3);
 const next={...first.progress.draft,additionalServices:[]};await saveOnboarding(f.repo,f.token,{revision:first.progress.revision,draft:next},now);await prepareOnboarding(f.repo,f.token,first.progress.revision+1,new MockGeocoder(),now);const all=await f.repo.transaction([],tx=>tx.find("offerings",{}));assert.equal(all.length,2);assert.equal(all.filter(o=>o.active).length,1);assert.deepEqual((await f.repo.transaction([],tx=>tx.get("resources",resource.id)))!.hours,resource.hours);
});


test("large multi-service autosaves do not inherit the browser keepalive body ceiling",async()=>{
 const {api}=await import("../components/core/api");const original=global.fetch;let last:boolean|undefined;
 global.fetch=async(input,init)=>{if(String(input).includes("op=session"))return Response.json({available:true,sandbox:true,csrf:"synthetic-csrf"});last=init?.keepalive;return Response.json({revision:1});};
 try{await api("onboarding-save",{draft:"synthetic"});assert.equal(last,true);await api("onboarding-save",{draft:"x".repeat(70000)});assert.equal(last,false);}finally{global.fetch=original;}
});

test("location verification and preparation share the existing abuse allowance",async()=>{
 const repo=new MemoryRepository();for(let i=0;i<60;i++)await rateLimit(repo,"edge:synthetic:"+locationRateOperation(i%2?"onboarding-location":"onboarding-prepare"),60,now,1);
 await assert.rejects(rateLimit(repo,"edge:synthetic:"+locationRateOperation("onboarding-location"),60,now,1));
 await assert.rejects(rateLimit(repo,"edge:synthetic:"+locationRateOperation("onboarding-prepare"),60,now,1));
 await rateLimit(repo,"edge:synthetic:"+locationRateOperation("onboarding-save"),60,now,1);
});
