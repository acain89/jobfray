import test from "node:test";
import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {createRequire} from "node:module";
import type {ChildProcess} from "node:child_process";
import {screenLogo} from "../lib/core/logo-screening";
const native=createRequire(import.meta.url)("node:child_process") as typeof import("node:child_process");
class Child extends EventEmitter {
 killed=false;closed=false;
 constructor(readonly mode:"ok"|"contact"|"hang"|"error"|"memory"="ok",readonly delayedClose=false){super();}
 send(){queueMicrotask(()=>{if(this.mode==="hang")return;if(this.mode==="error"){this.emit("error",Error("synthetic private detail"));return;}if(this.mode==="memory"){this.emit("message",{type:"usage",rssBytes:480*1048576,phase:"initialization"});return;}this.emit("message",{type:"result",code:this.mode==="ok"?"OK":"CONTACT"});this.close();});return true;}
 kill(){this.killed=true;if(!this.delayedClose)queueMicrotask(()=>this.close(1));return true;}
 close(code=0){if(!this.closed){this.closed=true;this.emit("close",code);}}
}
const asChild=(v:Child)=>v as unknown as ChildProcess,bytes=Buffer.from("synthetic validated image");
test("spawn/IPC/engine failures release admission and the next legitimate upload succeeds",async t=>{
 let mode:"throw"|"error"|"ok"="throw";t.mock.method(native,"fork",()=>{if(mode==="throw")throw Error("synthetic private spawn detail");return asChild(new Child(mode));});await assert.rejects(screenLogo(bytes),/Unable to check/);mode="error";await assert.rejects(screenLogo(bytes),/Unable to check/);mode="ok";await screenLogo(bytes);
});
test("a hanging initialization is killed at the deadline and cannot strand the lock",async t=>{
 t.mock.timers.enable({apis:["setTimeout"]});let child=new Child("hang");t.mock.method(native,"fork",()=>asChild(child));const scan=screenLogo(bytes),rejected=assert.rejects(scan,{status:503});t.mock.timers.tick(25000);await rejected;assert.equal(child.killed,true);child=new Child();await screenLogo(bytes);
});
test("memory excess is killed and does not poison subsequent legitimate screening",async t=>{let child=new Child("memory");t.mock.method(native,"fork",()=>asChild(child));await assert.rejects(screenLogo(bytes),{status:503});assert.equal(child.killed,true);child=new Child();await screenLogo(bytes);});
test("a failed or successful result does not release admission until OS process close",async t=>{
 let child=new Child("hang",true);t.mock.method(native,"fork",()=>asChild(child));t.mock.timers.enable({apis:["setTimeout"]});const scan=screenLogo(bytes),rejected=assert.rejects(scan,{status:503});t.mock.timers.tick(25000);await assert.rejects(screenLogo(bytes),{status:429});child.close(1);await rejected;child=new Child("ok");await screenLogo(bytes);
});
test("contact rejection and admission pressure retain fail-closed recovery",async t=>{
 let child=new Child("contact");t.mock.method(native,"fork",()=>asChild(child));await assert.rejects(screenLogo(bytes),{status:422,message:"Your logo contains prohibited contact information."});const usage=process.memoryUsage(),memory=t.mock.method(process,"memoryUsage",()=>({...usage,rss:321*1048576}));await assert.rejects(screenLogo(bytes),{status:503});memory.mock.restore();child=new Child();await screenLogo(bytes);
});

test("a real stalled subprocess is killed before a legitimate OCR subprocess is admitted",async t=>{
 const realFork=native.fork;let entered!:()=>void;const ready=new Promise<void>(r=>entered=r);let running:ChildProcess|undefined;
 t.mock.method(native,"fork",()=>{running=realFork("tests/fixtures/logo-hang.cjs",[],{stdio:["ignore","ignore","ignore","ipc"],windowsHide:true});running.on("message",()=>entered());return running;});
 t.mock.timers.enable({apis:["setTimeout"]});try{const scan=screenLogo(bytes),rejected=assert.rejects(scan,{status:503});await ready;t.mock.timers.tick(25000);await rejected;assert.ok(running?.exitCode!==null||running?.signalCode!==null);}finally{t.mock.timers.reset();t.mock.restoreAll();running?.kill("SIGKILL");}
 const sharp=(await import("sharp")).default,image=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="160"><rect width="300" height="160" fill="white"/><text x="20" y="100" font-size="60">Oak Studio</text></svg>')).png().toBuffer();await screenLogo(image);
});
