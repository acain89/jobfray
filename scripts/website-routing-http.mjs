// Loopback-only HTTP routing acceptance. No database or provider is configured.
import assert from "node:assert/strict";
import net from "node:net";
import { request as httpRequest } from "node:http";
import { spawn } from "node:child_process";
const clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const edge="synthetic-routing-edge-".repeat(3),origin="http://127.0.0.1:"+port;
const child=spawn(process.execPath,["--import","./scripts/verification-network-guard.mjs","node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env:{...clean,NODE_ENV:"production",JOBFRAY_PUBLIC_ORIGIN:"https://jobfray.com",JOBFRAY_BASE_HOST:"jobfray.com",JOBFRAY_EDGE_SECRET:edge,JOBFRAY_SANDBOX:"0",JOBFRAY_DATABASE_ENABLED:"0",JOBFRAY_PRODUCTION_PROVIDERS:"0",JOBFRAY_PROVIDER_OPERATIONS_ENABLED:"0",JOBFRAY_CHECKOUT_ENABLED:"0",JOBFRAY_PUBLIC_INDEXING_ENABLED:"0",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
let logs="";child.stdout.on("data",v=>logs+=v);child.stderr.on("data",v=>logs+=v);
const call=(host,path,headers={})=>new Promise((resolve,reject)=>{const req=httpRequest(origin+path,{headers:{host,"x-forwarded-host":host,"x-forwarded-proto":"https","x-forwarded-port":"443","x-jf-edge-secret":edge,"x-jf-client-ip":"203.0.113.8",...headers}},response=>{response.resume();resolve({status:response.statusCode,headers:new Headers(Object.entries(response.headers).flatMap(([k,v])=>Array.isArray(v)?v.map(item=>[k,item]):v===undefined?[]:[[k,v]]))});});req.on("error",reject);req.end();});
try {
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+"/api/health")).ok){ready=true;break;}}catch{}if(child.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,250));}assert.ok(ready,logs);
 const legacy=await call("jobfray.com","/sites/garden-care?untrusted=private");assert.equal(legacy.status,308);assert.equal(legacy.headers.get("location"),"https://garden-care.jobfray.com/");
 assert.equal((await call("garden-care.jobfray.com","/sites/other-business")).status,404);
 assert.equal((await call("garden-care.jobfray.com","/sites/garden-care")).headers.get("location"),"https://garden-care.jobfray.com/");
 assert.equal((await call("garden-care.jobfray.com","/login")).headers.get("location"),"https://jobfray.com/login");
 for(const host of ["evil.test","nested.garden-care.jobfray.com","jobfray.com:8443","admin.jobfray.com"])assert.equal((await call(host,"/")).status,421);
 assert.equal((await call("garden-care.jobfray.com","/",{"x-jf-edge-secret":"spoofed"})).status,403);
 const root=await call("garden-care.jobfray.com","/");assert.equal(root.status,404,logs);assert.equal(root.headers.get("location"),null);
 assert.equal((await call("jobfray.com","/sites/garden-care",{"x-forwarded-host":"evil.test","x-forwarded-proto":"http"})).headers.get("location"),"https://garden-care.jobfray.com/");
 console.log("PASS: real loopback HTTP production-mode canonical redirects, no tenant rewrite loop, cross-business rejection, spoofed ingress/host/port rejection, forwarded-host independence; no database/provider.");
}finally{if(child.exitCode===null){const done=new Promise(r=>child.once("exit",r));child.kill();await done;}}
