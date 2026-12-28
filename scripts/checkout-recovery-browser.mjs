// Isolated receipt presentation acceptance. Synthetic API responses only; no accounts or transactions.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import net from "node:net";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium,expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {isolatedLocalServer} from "./isolated-local-server.mjs";
import {localBrowserOptions} from "./local-browser-options.mjs";

const output=resolve("artifacts/assignment1-browser");await mkdir(output,{recursive:true});
const fixture=await isolatedLocalServer(output,"checkout-recovery-presentation");
const clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,["--import","./scripts/verification-network-guard.mjs","node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{cwd:fixture.root,env:{...clean,JOBFRAY_SANDBOX:"1",JOBFRAY_LOCAL_TEST:"1",JOBFRAY_PUBLIC_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
let logs="",browser;server.stdout.on("data",v=>logs+=v);server.stderr.on("data",v=>logs+=v);
const result={checks:[],scans:[],pageErrors:[],syntheticOnly:true};
try{
 let ready=false;for(let n=0;n<120;n++){try{if((await fetch(origin+"/api/health")).ok){ready=true;break;}}catch{}if(server.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,250));}assert.ok(ready,logs);
 browser=await chromium.launch(localBrowserOptions());const context=await browser.newContext();
 let state="NOT_STARTED",starts=0,release;const blocked=new Promise(r=>release=r);
 const receipt=()=>({requestId:"synthetic-request",reference:"JF-SYNTHETIC",accessToken:"synthetic-receipt-capability",status:state==="UNPAID"?"EXPIRED":"PENDING_PAYMENT",paymentResolution:state,canContinuePayment:["NOT_STARTED","PAYABLE"].includes(state),canChooseAppointment:state==="UNPAID",bookingHref:"/request/synthetic/service?mode=SERVICE",snapshot:{businessId:"synthetic",offeringId:"service",mode:"SERVICE",platformFeeCents:300,servicePrice:{kind:"FIXED",cents:10000},priceLabel:"Pay the business directly"},refundState:state==="RECOVERY"?"PENDING":null,financialSummary:null});
 await context.route("**/*",async route=>{
  const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
  if(url.pathname!=="/api/core")return route.continue();
  const body=route.request().method()==="POST"?route.request().postDataJSON():null,op=body?.op??url.searchParams.get("op");
  if(op==="session")return route.fulfill({json:{available:true,sandbox:true,csrf:"synthetic-csrf"}});
  if(op==="confirmation")return route.fulfill({json:receipt()});
  if(op==="mock-pay"){starts++;assert.equal(body.data.requestId,"synthetic-request");assert.equal(body.data.policyAcceptance,undefined);await blocked;state="VERIFYING";return route.fulfill({json:{status:"PENDING_PAYMENT"}});}
  throw Error("Unexpected synthetic browser API: "+op);
 });
 const page=await context.newPage();page.on("pageerror",e=>result.pageErrors.push(e.message));
 await page.goto(origin+"/confirmation");await page.getByRole("heading",{name:"Finish your booking",exact:true}).waitFor();
 assert.equal(await page.getByRole("checkbox").count(),0);
 const button=page.getByRole("button",{name:"Continue payment",exact:true});await button.click();await expect.poll(()=>starts).toBe(1);await expect(page.getByRole("button",{name:"Checking payment…",exact:true})).toBeDisabled();await page.getByRole("button",{name:"Checking payment…",exact:true}).evaluate(el=>el.click());assert.equal(starts,1);release();await page.getByRole("heading",{name:"Checking your payment",exact:true}).waitFor();
 result.checks.push("Interrupted payment resumes once, without another consent or review screen");
 for(const paymentState of ["PAYABLE","VERIFYING","UNPAID","REVIEW","RECOVERY"]){
  state=paymentState;await page.reload();await expect.poll(()=>page.locator(".customer-confirmation").count()).toBe(1);
  if(paymentState==="PAYABLE")await expect(page.getByRole("button",{name:"Continue payment",exact:true})).toBeVisible();
  else assert.equal(await page.getByRole("button",{name:"Continue payment",exact:true}).count(),0);
  assert.equal(await page.getByRole("link",{name:"Return to appointment selection",exact:true}).count(),paymentState==="UNPAID"?1:0);
  if(paymentState==="REVIEW")await page.getByText(/Please do not pay again. Contact JobFray support/).waitFor();
  if(paymentState==="RECOVERY"){await page.getByText("Your refund is awaiting confirmation.",{exact:true}).waitFor();assert.equal(await page.getByRole("heading",{name:"Booking fee refunded",exact:true}).count(),0);}
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,paymentState+" overflow "+width);
   const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();assert.deepEqual(axe.violations.map(v=>v.id),[],paymentState+" accessibility "+width);result.scans.push({state:paymentState,width,violations:0});
  }
  await page.screenshot({path:resolve(output,paymentState.toLowerCase()+".png"),fullPage:true});
 }
 state="VERIFYING";await page.reload();await page.getByRole("heading",{name:"Checking your payment",exact:true}).waitFor();await page.clock.install();await page.clock.fastForward(181000);await page.getByText(/Confirmation is taking longer than expected/).waitFor();await expect(page.getByRole("button",{name:"Check status",exact:true})).toBeVisible();assert.equal(starts,1);await page.clock.resume();
 result.checks.push("Safe actions for payable, uncertain, unpaid, operator-review and refund-pending states; bounded polling; responsive layouts and accessibility");
 assert.deepEqual(result.pageErrors,[]);console.log(JSON.stringify({checks:result.checks,scans:result.scans.length,pageErrors:0}));
}finally{
 await browser?.close();if(server.exitCode===null){const done=new Promise(r=>server.once("exit",r));server.kill();await done;}
 await writeFile(resolve(output,"server.log"),logs);await writeFile(resolve(output,"results.json"),JSON.stringify(result,null,2));
}
