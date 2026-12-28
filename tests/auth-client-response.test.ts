import test from "node:test";
import assert from "node:assert/strict";
import {readApplicationResponse,appSession,api,query} from "../components/core/api";
test("authentication response handling is actionable without exposing upstream HTML",async()=>{
 await assert.rejects(()=>readApplicationResponse(new Response("<html>private upstream detail</html>",{status:502})),/Please try again shortly/);
 await assert.rejects(()=>readApplicationResponse(Response.json({error:"Check your email address and password."},{status:400})),/Check your email/);
 await assert.rejects(()=>readApplicationResponse(Response.json({error:{secret:"internal"}},{status:503})),/could not be completed/);
 assert.deepEqual(await readApplicationResponse(Response.json({message:"received"})),{message:"received"});
});
test("concurrent bootstrap shares one request, and failed mutations are not retried",async()=>{
 const original=globalThis.fetch,windowDescriptor=Object.getOwnPropertyDescriptor(globalThis,"window"),events:unknown[]=[];let bootstrap=0,mutations=0;
 try {Object.defineProperty(globalThis,"window",{value:{dispatchEvent:(event:CustomEvent)=>events.push({type:event.type,detail:event.detail})},configurable:true});globalThis.fetch=async(_url,init)=>{if(init?.method==="POST"){mutations++;throw new TypeError("network down");}bootstrap++;await new Promise(resolve=>setTimeout(resolve,10));return Response.json({available:true,signedIn:true,sandbox:false,csrf:"synthetic-csrf"});};
 const sessions=await Promise.all([appSession(),appSession(),appSession()]);assert.equal(bootstrap,1);assert.ok(sessions.every(s=>s.csrf==="synthetic-csrf"));await assert.rejects(()=>api("register",{}),/Unable to connect\. Please try again/);assert.equal(mutations,1);
 assert.deepEqual(events,[{type:"jobfray-session-ready",detail:{signedIn:true}}],"one shared session result refreshes the header without broadcasting CSRF or account data");
 }finally{globalThis.fetch=original;if(windowDescriptor)Object.defineProperty(globalThis,"window",windowDescriptor);else Reflect.deleteProperty(globalThis,"window");}
});
test("interrupted session bootstrap times out and a later calendar bootstrap can recover",async context=>{
 const original=globalThis.fetch;let attempts=0;
 context.mock.timers.enable({apis:["setTimeout"]});
 try{
  globalThis.fetch=async(_url,init)=>{attempts++;if(attempts===1)return new Promise<Response>((_resolve,reject)=>init?.signal?.addEventListener("abort",()=>reject(new DOMException("Aborted","AbortError")),{once:true}));return Response.json({available:true,sandbox:false,csrf:"recovered-csrf"});};
  const interrupted=appSession(),same=appSession();assert.equal(interrupted,same);
  const failure=assert.rejects(interrupted,/Unable to connect/);context.mock.timers.tick(15000);await failure;
  assert.equal((await appSession()).csrf,"recovered-csrf");assert.equal(attempts,2);
 }finally{globalThis.fetch=original;context.mock.timers.reset();}
});
test("dashboard GETs and body reads time out without automatic retry and recover afterward",async context=>{
 const original=globalThis.fetch,windowDescriptor=Object.getOwnPropertyDescriptor(globalThis,"window");let calls=0,expiredEvents=0,finish!:(response:Response)=>void;context.mock.timers.enable({apis:["setTimeout"]});
 try{Object.defineProperty(globalThis,"window",{value:{dispatchEvent:()=>{expiredEvents++;}},configurable:true});globalThis.fetch=async()=>{calls++;return new Promise<Response>(resolve=>finish=resolve);};const pending=query("worker-jobs"),failed=assert.rejects(pending,/Unable to connect/);context.mock.timers.tick(15000);await failed;assert.equal(calls,1);
 globalThis.fetch=async()=>Response.json({restored:true});assert.deepEqual(await query("worker-workspace"),{restored:true});finish(Response.json({error:"Old session"},{status:401}));await new Promise(resolve=>setImmediate(resolve));assert.equal(expiredEvents,0,"a stale aborted 401 cannot invalidate a newer successful read");
 globalThis.fetch=async()=>new Response(new ReadableStream({start(){/* deliberately unfinished body */}}));const body=query("worker-workspace"),bodyFailure=assert.rejects(body,/Unable to connect/);context.mock.timers.tick(15000);await bodyFailure;
 globalThis.fetch=async()=>Response.json({restored:true});assert.deepEqual(await query("worker-jobs"),{restored:true});
 }finally{globalThis.fetch=original;context.mock.timers.reset();if(windowDescriptor)Object.defineProperty(globalThis,"window",windowDescriptor);else Reflect.deleteProperty(globalThis,"window");}
});
