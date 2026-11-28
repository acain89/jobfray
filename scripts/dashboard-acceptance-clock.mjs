// Explicit, nonce-bound clock for an isolated browser-test server only. Never imported by application code.
import assert from "node:assert/strict";
import fsPromises from "node:fs/promises";
import {syncBuiltinESMExports} from "node:module";
import {readFileSync,realpathSync,lstatSync} from "node:fs";
import {resolve,dirname,basename} from "node:path";
assert.equal(process.env.JOBFRAY_SANDBOX,"1");assert.equal(process.env.JOBFRAY_LOCAL_TEST,"1");assert.ok(!process.env.RENDER&&!process.env.RENDER_SERVICE_ID&&!process.env.JOBFRAY_DATABASE_ENABLED);
const origin=new URL(process.env.JOBFRAY_PUBLIC_ORIGIN);assert.equal(origin.hostname,"127.0.0.1");assert.equal(origin.protocol,"http:");
const root=realpathSync(process.cwd()),file=resolve(process.env.JF_ACCEPTANCE_CLOCK_FILE??"");assert.equal(dirname(file),root);assert.equal(basename(file),"clock.json");assert.ok(basename(root).startsWith("server-"));assert.ok(!lstatSync(file).isSymbolicLink());
const owner=JSON.parse(readFileSync(resolve(root,"fixture.json"),"utf8"));assert.equal(owner.purpose,"jobfray-dashboard-acceptance");assert.equal(owner.nonce,process.env.JF_ACCEPTANCE_CLOCK_NONCE);
const NativeDate=Date;function now(){const value=JSON.parse(readFileSync(file,"utf8"));assert.equal(value.nonce,owner.nonce);const time=NativeDate.parse(value.now);assert.ok(Number.isFinite(time));return time;}
globalThis.Date=new Proxy(NativeDate,{construct(target,args,newTarget){return Reflect.construct(target,args.length?args:[now()],newTarget);},apply(){return new NativeDate(now()).toString();},get(target,key,receiver){return key==="now"?now:Reflect.get(target,key,receiver);}});

// Keep the owned file sandbox's stale-lock age in the same clock domain as the test.
// Real lock age and all PID/ownership checks remain intact. Never patches other paths.
const physicalStat=fsPromises.stat,lock=resolve(root,"artifacts","phase3-runtime","transaction.lock");
fsPromises.stat=async function(path,...options){const result=await physicalStat(path,...options);if(typeof path==="string"&&resolve(path)===lock&&typeof result.mtimeMs==="number"){result.mtimeMs+=now()-NativeDate.now();result.mtime=new NativeDate(result.mtimeMs);}return result;};
syncBuiltinESMExports();
