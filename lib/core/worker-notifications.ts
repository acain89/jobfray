import {deliverNotifications} from "./booking";
import type {Repository} from "./repository";
import type {NotificationTransport} from "./providers";
import type {workerConfiguration} from "./worker-configuration";
export async function drainNotifications(repo:Repository,transport:NotificationTransport,config:ReturnType<typeof workerConfiguration>,now:Date,clock:()=>number=()=>performance.now(),before:()=>Promise<void>=async()=>{}){
 const began=clock(),deadline=began+config.notificationMs;let attempted=0,batches=0;
 while(attempted<config.notifications&&clock()<deadline){await before();if(clock()>=deadline)break;const n=await deliverNotifications(repo,transport,new Date(now.getTime()+clock()-began),Math.min(config.notificationBatch,config.notifications-attempted),{deadline,concurrency:config.notificationConcurrency,clock});batches++;attempted+=n;if(!n)break;}
 return {attempted,batches};
}
