"use client";
import {useRef,useState} from "react";
import {durationMinutes} from "@/lib/domain/duration";
export function DurationInput({label,value,onChange,max=1440,min=0}:{label:string;value:number;onChange:(n:number)=>void;max?:number;min?:number}){
 const root=useRef<HTMLFieldSetElement>(null);
 const [parts,setParts]=useState<{hours:string;minutes:string}|null>(null),[error,setError]=useState("");
 const valid=Number.isSafeInteger(value)?value:0;
 const shown=parts??{hours:String(Math.floor(valid/60)),minutes:String(valid%60)};
 const commit=()=>{try{const total=durationMinutes(shown.hours,shown.minutes,max);if(total<min)throw Error("Choose at least "+min+" minutes.");root.current?.querySelectorAll("input").forEach(e=>e.setCustomValidity(""));onChange(total);setParts(null);setError("");}catch(e){const message=(e as Error).message;setError(message);root.current?.querySelectorAll("input").forEach(e=>e.setCustomValidity(message));}};
 return <fieldset ref={root} className="duration-input" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))commit();}}><legend>{label}</legend><div className="form-grid">{(["hours","minutes"] as const).map(part=><label key={part}>{part==="hours"?"Hours":"Minutes"}<input type="text" inputMode="numeric" pattern="[0-9]*" aria-label={label+" "+part} aria-invalid={!!error} value={shown[part]} onChange={e=>{setParts({...shown,[part]:e.target.value});root.current?.querySelectorAll("input").forEach(e=>e.setCustomValidity(""));setError("");}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();commit();e.currentTarget.blur();}}}/></label>)}</div>{error&&<p role="alert">{error}</p>}</fieldset>;
}
export function CompactTime({label,value,onChange,end=false}:{label:string;value:number;onChange:(n:number)=>void;end?:boolean}){
 const minute=value===1440?0:value,hour=Math.floor(minute/60),period=hour>=12?"PM":"AM";
 const update=(h:number,m:number,p:string)=>onChange(end&&(h%12+(p==="PM"?12:0))*60+m===0?1440:(h%12+(p==="PM"?12:0))*60+m);
 return <fieldset className="compact-time" data-midnight={end&&value===1440}><legend>{label}</legend><div className="clock-controls"><select aria-label={label+" hour"} value={hour%12||12} onChange={e=>update(Number(e.target.value),minute%60,period)}>{Array.from({length:12},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select><span aria-hidden="true">:</span><select aria-label={label+" minute"} value={minute%60} onChange={e=>update(hour,Number(e.target.value),period)}>{Array.from({length:60},(_,i)=><option key={i} value={i}>{String(i).padStart(2,"0")}</option>)}</select><select aria-label={label+" AM or PM"} value={value===1440?"MIDNIGHT":period} onChange={e=>e.target.value==="MIDNIGHT"?onChange(1440):update(hour,minute%60,e.target.value)}><option>AM</option><option>PM</option>{end&&<option value="MIDNIGHT">12:00 AM (Midnight)</option>}</select></div></fieldset>;
}
