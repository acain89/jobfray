// Synthetic, in-memory only. No runtime bootstrap, environment credentials or provider requests.
import {MemoryRepository,TABLES} from "../../lib/core/repository";
import {fixture,now} from "../../tests/provider-fixtures";
import {retentionBatch} from "../../lib/core/retention";
async function main(){
const f=await fixture(1),rows=await f.repo.transaction([],async tx=>Promise.all(TABLES.map(async table=>({table,rows:await tx.find(table,{})}))));
for(const count of [100,1000])for(const limit of [10,100]){
 const repo=new MemoryRepository();
 await repo.transaction([],async tx=>{for(const group of rows)for(const row of group.rows)await tx.put(group.table,row);for(let i=0;i<count;i++)await tx.put("media",{id:"benchmark-"+String(i).padStart(6,"0"),businessId:f.business.id,ownerId:null,capabilityHash:null,kind:"QUOTE",bytes:"",contentType:"image/webp",createdAt:new Date(now.getTime()-3*86400000).toISOString(),expiresAt:new Date(now.getTime()-86400000).toISOString()});});
 const start=performance.now(),result=await retentionBatch(repo,now,{limit});
 console.log(JSON.stringify({fixtureMedia:count,batch:limit,durationMs:Math.round((performance.now()-start)*100)/100,scanned:result.scanned,eligible:result.eligible,providerRequests:0,destructiveMutations:0,rssBytes:process.memoryUsage().rss,measurement:"synthetic MemoryRepository preview, not PostgreSQL or production"}));
}
}
void main().catch(()=>{console.error("Synthetic retention benchmark failed");process.exitCode=1;});
