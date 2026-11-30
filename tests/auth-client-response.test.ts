import test from "node:test";
import assert from "node:assert/strict";
import {readApplicationResponse,appSession,api} from "../components/core/api";
test("authentication response handling is actionable without exposing upstream HTML",async()=>{
 await assert.rejects(()=>readApplicationResponse(new Response("<html>private upstream detail</html>",{status:502})),/Please try again shortly/);
 await assert.rejects(()=>readApplicationResponse(Response.json({error:"Check your email address and password."},{status:400})),/Check your email/);
 await assert.rejects(()=>readApplicationResponse(Response.json({error:{secret:"internal"}},{status:503})),/could not be completed/);
 assert.deepEqual(await readApplicationResponse(Response.json({message:"received"})),{message:"received"});
});
test("concurrent bootstrap shares one request, and failed mutations are not retried",async()=>{
 const original=globalThis.fetch;let bootstrap=0,mutations=0;
 try {globalThis.fetch=async(_url,init)=>{if(init?.method==="POST"){mutations++;throw new TypeError("network down");}bootstrap++;await new Promise(resolve=>setTimeout(resolve,10));return Response.json({available:true,sandbox:false,csrf:"synthetic-csrf"});};
 const sessions=await Promise.all([appSession(),appSession(),appSession()]);assert.equal(bootstrap,1);assert.ok(sessions.every(s=>s.csrf==="synthetic-csrf"));await assert.rejects(()=>api("register",{}),/Unable to connect\. Please try again/);assert.equal(mutations,1);
 }finally{globalThis.fetch=original;}
});
