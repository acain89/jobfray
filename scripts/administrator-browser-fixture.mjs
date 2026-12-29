import assert from "node:assert/strict";
import {readFile,writeFile,rename,realpath} from "node:fs/promises";
import {join,resolve,sep} from "node:path";
/** Operator action in an owned fixture only; the tested application still requires real ID pins. */
export async function pinFixtureAdministrators(directory){
 const root=await realpath(directory);assert.ok(root.startsWith(await realpath(resolve("artifacts"))+sep));
 const marker=JSON.parse(await readFile(join(root,"fixture.json"),"utf8"));assert.equal(await realpath(marker.root),root);assert.ok(marker.nonce);
 const state=JSON.parse(await readFile(join(root,"artifacts/phase3-runtime/state.json"),"utf8"));
 const ids=Object.values(state.accounts).filter(a=>a.verifiedAt&&!a.deletedAt).map(a=>a.id),payload={root,nonce:marker.nonce,ids};
 await writeFile(join(root,"administrator-pins.next"),JSON.stringify(payload));await rename(join(root,"administrator-pins.next"),join(root,"administrator-pins.json"));
 const deadline=Date.now()+5000;while(Date.now()<deadline){try{const ack=JSON.parse(await readFile(join(root,"administrator-pins-ack.json"),"utf8"));if(JSON.stringify(ack)===JSON.stringify(payload))return;}catch(error){if(error.code!=="ENOENT")throw error;}await new Promise(r=>setTimeout(r,10));}throw Error("Fixture administrator configuration was not acknowledged");
}
