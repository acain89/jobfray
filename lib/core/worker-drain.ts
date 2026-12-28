export interface WorkLane {name:string;limit:number;run:(remaining:number)=>Promise<number>}
/** Round-robin categories are independently bounded. External work already in flight is awaited, never abandoned. */
export async function drainWork(lanes:readonly WorkLane[],deadline:number,clock:()=>number=()=>performance.now(),before:()=>Promise<void>=async()=>{}){
 const used:Record<string,number>={},idle=new Set<string>();let calls=0;
 while(clock()<deadline){let progress=false;for(const lane of lanes){if(clock()>=deadline)break;if(idle.has(lane.name)||(used[lane.name]??0)>=lane.limit)continue;await before();if(clock()>=deadline)break;const remaining=lane.limit-(used[lane.name]??0),n=await lane.run(remaining);calls++;if(!Number.isSafeInteger(n)||n<0||n>remaining)throw Error("Invalid worker progress");if(!n){idle.add(lane.name);continue;}used[lane.name]=(used[lane.name]??0)+n;progress=true;}if(!progress)break;}
 return {used,calls};
}
