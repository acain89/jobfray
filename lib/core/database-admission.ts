import {AppError} from "./validation";
/** Bound application-side waiting without changing the approved Prisma/role connection budgets. */
export class DatabaseAdmission {
 private active=false;
 private waiting:{resolve:(release:()=>void)=>void;timer:ReturnType<typeof setTimeout>}[]=[];
 constructor(private capacity=32,private waitMs=5000){}
 acquire():Promise<()=>void>{
  if(!this.active){this.active=true;return Promise.resolve(this.release);}
  if(this.waiting.length>=this.capacity)return Promise.reject(new AppError("The service is busy. Please try again.",503));
  return new Promise((resolve,reject)=>{const entry={resolve,timer:setTimeout(()=>{this.waiting=this.waiting.filter(e=>e!==entry);reject(new AppError("The service is busy. Please try again.",503));},this.waitMs)};this.waiting.push(entry);});
 }
 private release=()=>{const next=this.waiting.shift();if(next){clearTimeout(next.timer);next.resolve(this.release);}else this.active=false;};
}
