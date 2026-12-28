export type ReadState<T>={status:"loading"|"ready"|"failed"|"auth";value:T|null};
/** One bounded read at a time. Cancellation and generation fences also cover loaders ignoring abort. */
export class RecoverableRead<T>{
 private state:ReadState<T>={status:"loading",value:null};private listeners=new Set<()=>void>();private active:{controller:AbortController;promise:Promise<boolean>}|undefined;private generation=0;
 constructor(private read:(signal:AbortSignal)=>Promise<T>,private timeoutMs=20000){}
 snapshot=()=>this.state;
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
 private publish(state:ReadState<T>){this.state=state;for(const listener of this.listeners)listener();}
 cancel=()=>{this.generation++;this.active?.controller.abort();this.active=undefined;};
 authenticationRequired=()=>{this.cancel();this.publish({status:"auth",value:null});};
 reload=():Promise<boolean>=>{
  if(this.active)return this.active.promise;
  const generation=++this.generation,controller=new AbortController();this.publish({...this.state,status:"loading"});
  const timer=setTimeout(()=>controller.abort(),this.timeoutMs);
  const aborted=new Promise<never>((_resolve,reject)=>controller.signal.addEventListener("abort",()=>reject(new DOMException("Aborted","AbortError")),{once:true}));
  const promise=Promise.race([Promise.resolve().then(()=>{if(controller.signal.aborted)throw new DOMException("Aborted","AbortError");return this.read(controller.signal);}),aborted]).then(value=>{if(generation!==this.generation)return false;this.publish({status:"ready",value});return true;},error=>{const auth=typeof error==="object"&&error!==null&&"status"in error&&error.status===401;if(generation===this.generation)this.publish({status:auth?"auth":"failed",value:auth?null:this.state.value});return false;}).finally(()=>{clearTimeout(timer);if(generation===this.generation)this.active=undefined;});
  this.active={controller,promise};return promise;
 };
}
