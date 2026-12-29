import {deliverNotifications} from "./booking";
import type {Repository} from "./repository";
import type {NotificationTransport} from "./providers";
import type {workerConfiguration} from "./worker-configuration";
export async function drainNotifications(repo:Repository,transport:NotificationTransport,config:ReturnType<typeof workerConfiguration>,now:Date,clock:()=>number=()=>performance.now(),before:()=>Promise<void>=async()=>{}){
 const began=clock(),deadline=began+config.notificationMs;let attempted=0,batches=0,quarantined=0;
 while(attempted+quarantined<config.notifications&&clock()<deadline){await before();if(clock()>=deadline)break;let blocked=0;const n=await deliverNotifications(repo,transport,new Date(now.getTime()+clock()-began),Math.min(config.notificationBatch,config.notifications-attempted-quarantined),{deadline,concurrency:config.notificationConcurrency,clock,onQuarantined:()=>{blocked++;}});batches++;attempted+=n;quarantined+=blocked;if(!n&&!blocked)break;}
 return {attempted,batches,quarantined};
}
