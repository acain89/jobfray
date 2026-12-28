import type {Repository} from "./repository";
import {rateLimit,hash} from "./security";
import {AppError} from "./validation";
export const CALENDAR_LIMITS={requestIp:300,calendarIp:840,calendarBrowser:84,calendarCost:14,slotsIp:600,slotsBrowser:60,cacheMs:15000,maxEntries:128,maxConcurrent:4,maxQueued:32} as const;
export class CalendarRateLimit extends AppError {readonly retryAfter=60;constructor(){super("Availability is busy. Please wait a minute and try again.",429);}}
async function calendarRate(repo:Repository,key:string,limit:number,now:Date,minutes=1,cost=1){try{await rateLimit(repo,key,limit,now,minutes,cost);}catch(error){if(error instanceof AppError&&error.status===429)throw new CalendarRateLimit();throw error;}}
type Entry={promise:Promise<unknown>;until:number;pending:boolean};
const pools=new WeakMap<Repository,Map<string,Entry>>();
const gates=new WeakMap<Repository,{active:number;waiting:(()=>void)[]}>();
async function bounded<T>(repo:Repository,compute:()=>Promise<T>){let gate=gates.get(repo);if(!gate){gate={active:0,waiting:[]};gates.set(repo,gate);}const shared=gate;
 if(shared.active>=CALENDAR_LIMITS.maxConcurrent){if(shared.waiting.length>=CALENDAR_LIMITS.maxQueued)throw new AppError("Availability is busy. Please try again shortly.",503);await new Promise<void>((resolve,reject)=>{const enter=()=>{clearTimeout(timer);resolve();};const timer=setTimeout(()=>{shared.waiting=shared.waiting.filter(f=>f!==enter);reject(new AppError("Availability is busy. Please try again shortly.",503));},5000);shared.waiting.push(enter);});}else shared.active++;
 try{return await compute();}finally{const next=shared.waiting.shift();if(next)next();else shared.active--;}
}
/** Only public snapshots may survive completion; private reads coalesce strictly within their authorization scope. */
export async function readCalendar<T>(repo:Repository,ip:string,browser:string,scope:string,parameters:string,privateRead:boolean,now:Date,compute:()=>Promise<T>,authorize?:()=>Promise<void>):Promise<T>{
 await calendarRate(repo,"calendar-request-ip:"+ip,CALENDAR_LIMITS.requestIp,now,1);
 if(privateRead&&!authorize)throw new AppError("Availability needs authorization.",403);if(authorize)await authorize();
 let pool=pools.get(repo);if(!pool){pool=new Map();pools.set(repo,pool);}
 for(const[key,row]of pool)if(!row.pending&&row.until<=now.getTime())pool.delete(key);
 const key=hash(browser+"|"+scope+"|"+parameters),old=pool.get(key);if(old&&(old.pending||old.until>now.getTime()))return old.promise as Promise<T>;
 if(pool.size>=CALENDAR_LIMITS.maxEntries){const idle=[...pool].find(([,r])=>!r.pending);if(idle)pool.delete(idle[0]);else throw new AppError("Availability is busy. Please try again shortly.",503);}
 const bucket=pool,entry:Entry={pending:true,until:now.getTime()+CALENDAR_LIMITS.cacheMs,promise:Promise.resolve(null)};
 entry.promise=(async()=>{await calendarRate(repo,"calendar-browser:"+browser,CALENDAR_LIMITS.calendarBrowser,now,1,CALENDAR_LIMITS.calendarCost);await calendarRate(repo,"calendar-ip:"+ip,CALENDAR_LIMITS.calendarIp,now,1,CALENDAR_LIMITS.calendarCost);return bounded(repo,compute);})().then(value=>{entry.pending=false;if(privateRead)bucket.delete(key);return value;},error=>{bucket.delete(key);throw error;});
 pool.set(key,entry);return entry.promise as Promise<T>;
}
export async function limitSlotRead(repo:Repository,ip:string,browser:string,now:Date){await calendarRate(repo,"slot-browser:"+browser,CALENDAR_LIMITS.slotsBrowser,now,1);await calendarRate(repo,"slot-ip:"+ip,CALENDAR_LIMITS.slotsIp,now,1);}
