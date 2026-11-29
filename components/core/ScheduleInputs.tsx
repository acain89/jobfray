"use client";
import {NumericInput} from "./NumericInput";
export function DurationInput({label,value,onChange,max=1440}:{label:string;value:number;onChange:(n:number)=>void;max?:number}){
 const valid=Number.isFinite(value)?value:0;
 return <fieldset className="duration-input"><legend>{label}</legend><div className="form-grid"><label>Hours<NumericInput aria-label={label+" hours"} min={0} max={Math.floor(max/60)} step={1} value={Math.floor(valid/60)} onChange={e=>onChange(Number(e.target.value)*60+valid%60)}/></label><label>Minutes<NumericInput aria-label={label+" minutes"} min={0} max={59} step={1} value={valid%60} onChange={e=>onChange(Math.floor(valid/60)*60+Number(e.target.value))}/></label></div></fieldset>;
}
export function CompactTime({label,value,onChange,end=false}:{label:string;value:number;onChange:(n:number)=>void;end?:boolean}){
 const minute=value===1440?0:value,hour=Math.floor(minute/60),period=hour>=12?"PM":"AM";
 const update=(h:number,m:number,p:string)=>onChange((h%12+(p==="PM"?12:0))*60+m);
 return <fieldset className="compact-time"><legend>{label}</legend><div className="clock-controls"><select aria-label={label+" hour"} value={hour%12||12} onChange={e=>update(Number(e.target.value),minute%60,period)}>{Array.from({length:12},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select><span aria-hidden="true">:</span><select aria-label={label+" minute"} value={minute%60} onChange={e=>update(hour,Number(e.target.value),period)}>{Array.from({length:60},(_,i)=><option key={i} value={i}>{String(i).padStart(2,"0")}</option>)}</select><select aria-label={label+" AM or PM"} value={period} onChange={e=>update(hour,minute%60,e.target.value)}><option>AM</option><option>PM</option></select></div>{end&&<label className="check"><input type="checkbox" checked={value===1440} onChange={e=>onChange(e.target.checked?1440:1020)}/>Midnight at end of day</label>}</fieldset>;
}
