import test from "node:test";
import assert from "node:assert/strict";
import {phone,hours} from "../lib/core/validation";
import {emptyOnboarding,setupTimeZoneLabel,newSetupService,onboardingDraft,setupHours,setupIssue,validateSetupStep} from "../lib/domain/onboarding";
for(const input of ["(936) 555-0123","936-555-0123","9365550123","19365550123","+19365550123"])test(`US normalization: ${input}`,()=>assert.equal(phone(input),"+19365550123"));
for(const input of ["+442079460123","+61412345678","+819012345678"])test(`preserve international: ${input}`,()=>assert.equal(phone(input),input));
for(const input of ["442079460123","00442079460123","+1","abc","+10005550123","936555012"])test(`reject ambiguous phone: ${input}`,()=>assert.throws(()=>phone(input)));
test("profile error is attributed to step one while partial drafts remain saveable",()=>{const d=emptyOnboarding().draft;d.step=4;assert.equal(onboardingDraft(d).step,4);assert.equal(setupIssue(d)?.step,0);assert.throws(()=>validateSetupStep(d,0));});
test("midnight, noon, end of day, exact legacy precision and multiple intervals survive",()=>{const d=emptyOnboarding().draft;d.schedule.hours={weekly:{"1":[{start:0,end:720},{start:721,end:1440}]},exceptions:{"2026-12-01":[]},blocked:[]};assert.deepEqual(setupHours(onboardingDraft(d)),d.schedule.hours);});
for(const weekly of [{"1":[{start:NaN,end:100}]},{"1":[{start:0,end:NaN}]},{"1":[{start:720,end:720}]},{"1":[{start:900,end:500}]},{"1":[{start:0,end:721},{start:720,end:900}]}])test("malformed or overlapping windows never persist",()=>assert.throws(()=>hours({weekly,exceptions:{},blocked:[]})));
test("all fulfillment methods require independently configured business hours",()=>{const d=emptyOnboarding().draft;d.item={...d.item,name:"Test",description:"Service",amount:"10"};d.serving=["TRAVEL"];assert.throws(()=>validateSetupStep(d,4),/business hours/);d.serving=["VISIT"];assert.throws(()=>validateSetupStep(d,4),/business hours/);d.schedule.storefrontHours={weekly:{},exceptions:{},blocked:[]};assert.throws(()=>validateSetupStep(d,4),/business hours/);d.schedule.storefrontHours={weekly:{"1":[{start:480,end:1200}]},exceptions:{},blocked:[]};validateSetupStep(d,4);assert.ok(Object.values(setupHours(d).weekly).some(w=>w.length));});
test("shared notice remains consistent while individual legacy duration commitments survive",()=>{
 const d=emptyOnboarding().draft;delete d.schedule.hours;d.schedule.storefrontHours={weekly:{"1":[{start:480,end:1200}]},exceptions:{},blocked:[]};d.serving=["TRAVEL"];d.item={...d.item,name:"First",description:"Service",amount:"10",before:"5"};
 d.additionalServices=[{key:"second",serving:["TRAVEL"],item:{...d.item,duration:"75",before:"10"}}];
 validateSetupStep(d,4);d.schedule.sharedSettings=true;validateSetupStep(d,4);d.additionalServices[0]!.item.notice="30";assert.throws(()=>validateSetupStep(d,4),/Shared appointment/);d.additionalServices[0]!.item.notice=d.item.notice;
 d.additionalServices[0]!.item.before="5";validateSetupStep(d,4);assert.equal(d.item.duration,"60");assert.equal(d.additionalServices[0]!.item.duration,"75");
});
test("new services inherit shared notice without inheriting obsolete buffers",()=>{
 const d=emptyOnboarding().draft;delete d.schedule.hours;d.schedule.sharedSettings=true;d.item.before="7";d.item.after="11";d.item.notice="37";d.item.duration="90";
 const next=newSetupService(d,"new-service");assert.equal(next.item.before,"0");assert.equal(next.item.after,"0");assert.equal(d.item.before,"7");assert.equal(d.item.after,"11");assert.equal(next.item.notice,"37");assert.equal(next.item.duration,"60");assert.equal(d.item.duration,"90");
 d.schedule.sharedSettings=false;assert.equal(newSetupService(d,"individual").item.before,"0");
});

test("invalid saved timezone can render for correction without crashing",()=>{assert.equal(setupTimeZoneLabel("Invalid/Zone"),"Choose a valid time zone");assert.match(setupTimeZoneLabel("America/Chicago"),/Central/);});

test("blocked periods reject normalized invalid calendar dates and malformed UTC times",()=>{
 for(const start of ["2026-02-31T09:00:00Z","2026-12-01T24:01:00Z","2026-12-01T09:60:00Z","not-a-date"]){assert.throws(()=>hours({weekly:{},exceptions:{},blocked:[{start,end:"2026-12-02T10:00:00Z"}]}));}
 for(const start of ["2026-12-01T09:00Z","2026-12-01T09:00:00Z","2026-12-01T09:00:00.123Z","2026-12-01T24:00:00Z"])assert.equal(hours({weekly:{},exceptions:{},blocked:[{start,end:"2026-12-02T10:00:00Z"}]}).blocked[0]!.start,start);
});
