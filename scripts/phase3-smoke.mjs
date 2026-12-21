import {isolatedLocalServer} from "./isolated-local-server.mjs";
import {confirmBrowserGeography} from "./public-geography-http-fixture.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
const external=process.env.JOBFRAY_SMOKE_ORIGIN;
let server;
let origin=external;
if(!origin){const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));origin=`http://127.0.0.1:${port}`;
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
  const output=resolve("artifacts/premium-dec20/application-fixture");await mkdir(output,{recursive:true});const fixture=await isolatedLocalServer(output,"premium-dec20-http");
  server=spawn(process.execPath,["--import","./scripts/verification-network-guard.mjs","node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{cwd:fixture.root,env:{...env,JOBFRAY_SANDBOX:"1",JOBFRAY_LOCAL_TEST:"1",JOBFRAY_PUBLIC_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","ignore","pipe"]});
}
const jar=new Map();let csrf="";
async function call(path,options={}){const r=await fetch(origin+path,{...options,headers:{Cookie:[...jar].map(([k,v])=>k+"="+v).join(";"),...options.headers}});for(const value of r.headers.getSetCookie()){const pair=value.split(";")[0],i=pair.indexOf("=");jar.set(pair.slice(0,i),pair.slice(i+1));}return r;}
async function get(op){const r=await call("/api/core?op="+op);assert.equal(r.status,200,"GET "+op);return r.json();}
async function post(op,data,expect=200){if(op==="checkout")data={...data,policyAcceptance:{accepted:true,terms:"jf-terms-v4-2026-12-21",privacy:"jf-privacy-v4-2026-12-21",cancellationRefund:"jf-cancellation-refund-v2-2026-12-09",consent:"jf-booking-consent-v3-2026-12-21"}};if(op==="checkout"&&!Object.hasOwn(data,"turnstileToken"))data={...data,turnstileToken:"local-pass:"+randomUUID()};const r=await call("/api/core",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json","x-csrf-token":csrf},body:JSON.stringify({op,data})});const v=await r.json();assert.equal(r.status,expect,op+" failed: "+(v.error??""));if(v.csrf)csrf=v.csrf;return v;}
try{
  for(let i=0;i<100;i++){try{if((await fetch(origin+"/api/health")).ok)break;}catch{}if(server?.exitCode!==null&&server?.exitCode!==undefined)throw new Error("Sandbox server exited");await new Promise(r=>setTimeout(r,200));}
  csrf=(await get("session")).csrf;assert.equal((await call("/sandbox/inbox")).status,200);
  const malicious=await call("/api/core",{method:"POST",headers:{Origin:"https://cross-origin.invalid","Content-Type":"application/json","x-csrf-token":csrf},body:JSON.stringify({op:"register",data:{}})});assert.equal(malicious.status,403);
  const id=randomUUID().slice(0,8),email=`smoke-${id}@example.test`,password="Synthetic smoke password 2026!";
  await post("register",{email,password});let inbox=await get("sandbox-inbox");const verification=inbox.items.find(v=>v.destination===email&&v.kind==="VERIFY_EMAIL").body;
  await post("verify-email",{token:verification});await post("login",{email,password});
  const profile={name:"Willow & Field "+id,slug:"willow-field-"+id,category:"other",description:"Thoughtful local help, useful rentals and welcoming spaces.",email,phone:"+15125550123",address:"100 Test Lane, Austin, TX 78701",addressPublic:false,city:"Austin",zip:"78701",latitude:0,longitude:0,timeZone:"America/Chicago",modes:["SERVICE"],directory:true};
  const business=await post("save-profile",profile),hours={weekly:Object.fromEntries(Array.from({length:7},(_,i)=>[String(i),[{start:0,end:1440}]])),exceptions:{},blocked:[]};
  const resource=await post("save-resource",{businessId:business.id,resource:{name:"Shared local capacity",capacity:20,hours,businessHours:hours}});
  const common={fulfillments:["MOBILE","STOREFRONT"],radiusMiles:10};
  const historicalConfigurations=[{...common,mode:"SERVICE",price:{kind:"STARTING",cents:7501},durationMinutes:60,bufferBefore:0,bufferAfter:0,noticeMinutes:0},{...common,mode:"RENTAL",price:{kind:"HOURLY",cents:1500},minimumUnits:1,turnaroundMinutes:0,noticeMinutes:0},{...common,mode:"QUOTE",price:{kind:"VARIABLE"}},{...common,mode:"RESERVATION",price:{kind:"PER_PERSON",cents:2000},capacityUnit:"PERSON",interval:"SLOT",slotMinutes:60,minimumParty:1,maximumParty:8,noticeMinutes:0,arrivalInstructions:"Your arrival details are included in this protected confirmation."}];
  const configurations=[{...common,mode:"SERVICE",price:{kind:"ESTIMATED",minimumCents:2500,maximumCents:7500},durationMinutes:60,bufferBefore:0,bufferAfter:0,noticeMinutes:0}];
  for(const c of historicalConfigurations.filter(c=>c.mode!=="SERVICE"))await post("save-offering",{businessId:business.id,offering:{name:"Retired creation",description:"Must reject",photos:[],active:true,resourceId:resource.id,configurations:[c]}},400);
  for(const price of [{kind:"ESTIMATED",minimumCents:200,maximumCents:100},{kind:"FIXED",cents:1.5},{kind:"FIXED",cents:100,maximumCents:200}])await post("save-offering",{businessId:business.id,offering:{name:"Invalid price",description:"Must reject",photos:[],active:true,resourceId:resource.id,configurations:[{...configurations[0],price}]}},400);
  const item=await post("save-offering",{businessId:business.id,offering:{name:"A better local connection",description:"Book practical help, rent what you need, request a quote or reserve space.",photos:[],active:true,resourceId:resource.id,configurations}});
  await post("autosave",{businessId:business.id,revision:(await get("workspace")).business.revision,design:true,content:{headline:"Good things happen locally.",description:"A welcoming home for thoughtful service, useful rentals and time well spent. Choose the way you would like to connect.",gallery:[],testimonials:[],theme:{page:0,components:1,trim:0,button:"SOFT",letters:0}}});
  await post("save-worker-details",{businessId:business.id,workerName:"Synthetic worker",licensed:"NO",insured:"NOT_APPLICABLE"});
  await confirmBrowserGeography(post,get,business.id);await post("publish",{businessId:business.id});
  for(const retired of ["RENTAL","RESERVATION"]){const selection={businessId:business.id,offeringId:item.id,mode:retired,fulfillment:"STOREFRONT",quantity:1,partySize:1,startLocal:"",endLocal:"",ambiguity:"REJECT",contact:{name:"Synthetic customer",email:"synthetic-customer@example.test",phone:"+15125550124",address:"",notes:""},photos:[]};await post("review",{selection},503);await post("checkout",{selection,review:{},confirmedPhone:selection.contact.phone,capability:"unavailable",idempotencyKey:"retired-"+retired},503);}
  const publicHtml=await (await call("/sites/"+business.slug)).text();assert.ok(publicHtml.includes("A welcoming home for thoughtful service, useful rentals and time well spent. Choose the way you would like to connect."));assert.ok(!publicHtml.includes(profile.address));assert.ok(!publicHtml.includes(profile.phone));
  const find=await (await call("/find?zip=78701&mode=SERVICE&q="+encodeURIComponent(profile.name))).text();assert.ok(find.includes(profile.slug));assert.ok(!find.includes(profile.address));
  const qr=await call("/api/qr");assert.equal(qr.status,200);assert.ok((await qr.text()).includes("<svg"));
  await post("contact-start",{phone:"+15125550124"},404);await post("contact-verify",{challengeId:"retired",code:"000000"},404);
  const phone="+15125550124",capability=(await post("request-capability",{businessId:business.id})).capability;
  const png=await sharp({create:{width:32,height:32,channels:3,background:"#77a08b"}}).png().toBuffer();
  const upload=await call("/api/media",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json","x-csrf-token":csrf},body:JSON.stringify({businessId:business.id,kind:"QUOTE",bytes:png.toString("base64"),contentType:"image/png",capability,phone})});assert.equal(upload.status,200);const photo=(await upload.json()).id;
  const dateParts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(p=>[p.type,p.value]));const date=new Date(Date.parse(`${dateParts.year}-${dateParts.month}-${dateParts.day}T12:00Z`)+86400000).toISOString().slice(0,10);
  const receipts=[];let lastToken="";
  for(const mode of profile.modes){const selection={businessId:business.id,offeringId:item.id,mode,fulfillment:"STOREFRONT",quantity:mode==="RENTAL"?2:1,partySize:mode==="RESERVATION"?3:1,startLocal:mode==="QUOTE"?"":date+"T10:00",endLocal:mode==="QUOTE"?"":date+(mode==="RENTAL"?"T12:00":"T11:00"),ambiguity:"REJECT",contact:{name:"Synthetic customer",email:"synthetic-customer@example.test",phone,address:"",notes:mode==="QUOTE"?"A short synthetic job description":""},photos:mode==="QUOTE"?[photo]:[]};
    if(mode==="QUOTE"){await post("review",{selection},503);await post("checkout",{selection,review:{},capability,confirmedPhone:phone,idempotencyKey:"blocked-quote-"+id},503);continue;}
    const review=(await post("review",{selection})).snapshot;
    await post("checkout",{selection,review,capability,idempotencyKey:"missing-phone-"+id+mode},400);
    await post("checkout",{selection,review,capability,confirmedPhone:"+15125550199",idempotencyKey:"wrong-phone-"+id+mode},400);
    const browserCookie=jar.get("jf_request_browser");jar.set("jf_request_browser","synthetic-other-browser-binding");await post("checkout",{selection,review,capability,confirmedPhone:phone,idempotencyKey:"stolen-cap-"+id+mode},403);jar.set("jf_request_browser",browserCookie);
    await post("checkout",{selection,review:{...review,platformFeeCents:1},capability,confirmedPhone:phone,idempotencyKey:"tamper-fee-"+id+mode},409);
    await post("checkout",{selection,review,capability,confirmedPhone:phone,idempotencyKey:"missing-bot-"+id+mode,turnstileToken:undefined},403);
    await post("checkout",{selection,review,capability,confirmedPhone:phone,idempotencyKey:"bad-bot-"+id+mode,turnstileToken:"invalid"},403);
    const checkout=await post("checkout",{selection,review,capability,confirmedPhone:phone,idempotencyKey:"smoke-"+id+mode}),again=await post("checkout",{selection,review,capability,confirmedPhone:phone,idempotencyKey:"smoke-"+id+mode});assert.equal(checkout.requestId,again.requestId);assert.equal(checkout.snapshot.customerPhone,phone);
    assert.deepEqual(checkout.snapshot.servicePrice,{kind:"ESTIMATED",minimumCents:2500,maximumCents:7500});assert.equal(checkout.snapshot.underlyingSubtotalCents,null);assert.equal(checkout.snapshot.platformFeeCents,300);await post("mock-pay",{requestId:checkout.requestId});
    lastToken=checkout.confirmationToken;const receipt=await get("confirmation");assert.ok(receipt.request);assert.equal(receipt.request.businessPhone,profile.phone);receipts.push(receipt);
    if(mode!=="QUOTE"){const calendar=await call("/api/calendar");assert.equal(calendar.status,200);assert.ok((await calendar.text()).includes("BEGIN:VCALENDAR"));}
  }
  const w=await get("workspace");assert.equal(w.requests.length,1);await post("sandbox-reconcile",{});const finalInbox=await get("sandbox-inbox");assert.ok(finalInbox.items.some(v=>v.kind==="CONFIRMED_REQUEST"&&v.channel==="EMAIL"));assert.ok(finalInbox.items.every(v=>v.channel==="EMAIL"||v.channel==="PUSH"));
  await mkdir(resolve("artifacts"),{recursive:true});
  await writeFile(resolve("artifacts","phase3-browser-fixture.json"),JSON.stringify({email,password,slug:business.slug,businessId:business.id,offeringId:item.id,confirmationLink:"/confirmation#access="+lastToken},null,2));
  console.log("PASS: real HTTP registration, verification, login, CSRF rejection, onboarding, catalog, publication, directory privacy, QR, upload and service-only idempotent mock payment/confirmation/calendar workflows and free-quote payment rejection. No live provider or database.");
}finally{if(server&&server.exitCode===null){const done=new Promise(r=>server.once("exit",r));server.kill();await done;}}
