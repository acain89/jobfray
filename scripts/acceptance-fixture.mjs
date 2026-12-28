// Owned local acceptance storage only. Never import this module from application code.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readFile,writeFile,lstat,realpath,unlink,rm,readdir} from "node:fs/promises";
import {resolve,join,basename,dirname,sep} from "node:path";
export const ACCEPTANCE_TIME="2027-01-05T12:00:00.000Z"; // Tuesday; Wednesday occupied, next Monday empty.
export async function freezeContextDate(context){await context.addInitScript(time=>{const Native=Date,value=Native.parse(time);globalThis.Date=new Proxy(Native,{construct(target,args,newTarget){return Reflect.construct(target,args.length?args:[value],newTarget);},apply(){return new Native(value).toString();},get(target,key,receiver){return key==="now"?()=>value:Reflect.get(target,key,receiver);}});},ACCEPTANCE_TIME);}
export async function fixtureClock(root){const nonce=randomUUID(),file=join(root,"clock.json");await writeFile(join(root,"fixture.json"),JSON.stringify({purpose:"jobfray-dashboard-acceptance",nonce,root}));await writeFile(file,JSON.stringify({nonce,now:ACCEPTANCE_TIME}));return {JF_ACCEPTANCE_CLOCK_FILE:file,JF_ACCEPTANCE_CLOCK_NONCE:nonce};}
export async function disposeAcceptanceFixture(root){
 const repository=await realpath(process.cwd()),owned=resolve(root);assert.ok(owned.startsWith(repository+sep+"artifacts"+sep));assert.ok(basename(owned).startsWith("server-"));assert.equal(await realpath(owned),owned);const marker=JSON.parse(await readFile(join(owned,"fixture.json"),"utf8"));assert.equal(marker.root,owned);
 // Remove junctions explicitly before recursively removing the owned fixture's regular files.
 for(const name of await readdir(owned)){const path=join(owned,name),stat=await lstat(path);if(stat.isSymbolicLink()){assert.equal(dirname(path),owned);assert.equal(await realpath(path),await realpath(join(repository,name)));await unlink(path);}}
 await rm(owned,{recursive:true,force:true,maxRetries:10,retryDelay:100});return {fixtureRemoved:true};
}
