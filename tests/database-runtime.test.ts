import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import type {Runtime} from "../lib/core/runtime";
test("concurrent production runtime callers share one bounded Prisma pool",async t=>{
 const native=createRequire(import.meta.url)("@prisma/client") as typeof import("@prisma/client");
 const state=globalThis as typeof globalThis&{jobfrayRuntime?:Promise<Runtime>},previous=state.jobfrayRuntime;
 const env={...process.env};let constructed=0,effective="";
 t.mock.method(native,"PrismaClient",class {constructor(options:{datasources:{db:{url:string}}}){constructed++;effective=options.datasources.db.url;}} as unknown as typeof native.PrismaClient);
 try{
  delete state.jobfrayRuntime;
  for(const key of ["JOBFRAY_SANDBOX","JOBFRAY_PRODUCTION_PROVIDERS","JOBFRAY_PROVIDER_OPERATIONS_ENABLED","JOBFRAY_CHECKOUT_ENABLED","JOBFRAY_FREE_QUOTES_ENABLED","JOBFRAY_CUSTOMER_ID_KEY","JOBFRAY_WORKER_MODE","JOBFRAY_REFUND_PROCESSING_ENABLED"])delete process.env[key];
  Object.assign(process.env,{NODE_ENV:"production",JOBFRAY_DATABASE_ENABLED:"1",JOBFRAY_RELEASE_DB_VERIFIED:"1",JOBFRAY_CONFIRMATION_KEY:"synthetic-confirmation-key-123456789012345",JOBFRAY_CONFIRMATION_PREVIOUS_KEYS:"{}",JOBFRAY_PUBLIC_ORIGIN:"https://jobfray.com",DATABASE_URL:"postgresql://jobfray_app:synthetic@dpg-dc2u9qmtlv9c738ork2g-a.oregon-postgres.render.com/jobfray?connection_limit=2"});
  const {runtime}=await import("../lib/core/runtime");const calls=Array.from({length:40},()=>runtime());assert.ok(calls.every(p=>p===calls[0]));const values=await Promise.all(calls);assert.ok(values.every(v=>v.repo===values[0]!.repo));assert.equal(constructed,1);assert.equal(new URL(effective).searchParams.get("connection_limit"),"1");assert.equal((await runtime()).repo,values[0]!.repo);assert.equal(constructed,1);
 }finally{for(const key of Object.keys(process.env))if(!(key in env))delete process.env[key];Object.assign(process.env,env);if(previous)state.jobfrayRuntime=previous;else delete state.jobfrayRuntime;}
});
