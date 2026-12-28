/** Bounded browser-memory reuse only; no calendar or quote data is persisted to storage. */
export const CALENDAR_FRESH_MS=60000;
interface Entry {controller:AbortController;users:Set<symbol>;promise:Promise<unknown>;settled:boolean;until:number;value?:unknown}
export class CalendarRequests {
 private entries=new Map<string,Entry>();private blocked=new Map<string,number>();
 constructor(private clock:()=>number=Date.now,private timeoutMs=15000){if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000)throw Error("Invalid availability timeout");}
 async read(key:string,load:(signal:AbortSignal)=>Promise<unknown>,signal:AbortSignal,privateRead=false):Promise<unknown>{
  if(signal.aborted)throw new DOMException("Aborted","AbortError");
  const now=this.clock();if((this.blocked.get(key)??0)>now)throw Error("Availability is busy. Please wait a minute and try again.");
  for(const[k,e]of this.entries)if(e.settled&&e.until<=now)this.entries.delete(k);
  let entry=this.entries.get(key);
  if(entry?.settled)return entry.value;
  if(!entry){
   if([...this.entries.values()].filter(e=>!e.settled).length>=8)throw Error("Please wait for availability to finish loading.");
   if(this.entries.size>=32){const idle=[...this.entries].find(([,e])=>e.settled);if(idle)this.entries.delete(idle[0]);}
   const controller=new AbortController(),row:Entry={controller,users:new Set(),promise:Promise.resolve(null),settled:false,until:now+CALENDAR_FRESH_MS};
   let timedOut=false;const timer=setTimeout(()=>{timedOut=true;controller.abort();},this.timeoutMs);
   const aborted=new Promise<never>((_resolve,reject)=>controller.signal.addEventListener("abort",()=>reject(timedOut?Error("Availability did not load. Please try again."):new DOMException("Aborted","AbortError")),{once:true}));
   row.promise=Promise.race([Promise.resolve().then(()=>load(controller.signal)),aborted]).then(value=>{row.settled=true;row.value=value;row.until=this.clock()+CALENDAR_FRESH_MS;if(privateRead&&this.entries.get(key)===row)this.entries.delete(key);return value;},error=>{row.settled=true;if(this.entries.get(key)===row)this.entries.delete(key);if(error instanceof CalendarRateError){if(this.blocked.size>=32)this.blocked.delete(this.blocked.keys().next().value!);this.blocked.set(key,this.clock()+60000);}throw error;}).finally(()=>clearTimeout(timer));this.entries.set(key,row);entry=row;
  }
  const row=entry,user=Symbol();row.users.add(user);
  return new Promise((resolve,reject)=>{const detach=()=>{row.users.delete(user);signal.removeEventListener("abort",abort);if(!row.users.size&&!row.settled)queueMicrotask(()=>{if(!row.users.size&&!row.settled){if(this.entries.get(key)===row)this.entries.delete(key);row.controller.abort();}});};const abort=()=>{detach();reject(new DOMException("Aborted","AbortError"));};signal.addEventListener("abort",abort,{once:true});row.promise.then(value=>{if(!signal.aborted){detach();resolve(value);}},error=>{if(!signal.aborted){detach();reject(error);}});});
 }
}
export class CalendarRateError extends Error {constructor(){super("Availability is busy. Please wait a minute and try again.");}}
export function calendarRefreshDue(visible:boolean,last:number,now:number){return visible&&now-last>=CALENDAR_FRESH_MS;}
