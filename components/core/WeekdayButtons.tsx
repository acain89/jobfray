"use client";
const names=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export function WeekdayButtons({selected,onToggle,prefix=""}:{selected:number[];onToggle:(day:number,enabled:boolean)=>void;prefix?:string}){
 return <div className="day-selector" role="group" aria-label={prefix+"Weekdays"}>{[1,2,3,4,5,6,0].map(day=><button key={day} type="button" className="weekday-button" aria-label={prefix+names[day]} aria-pressed={selected.includes(day)} onClick={()=>onToggle(day,!selected.includes(day))}>{names[day]!.slice(0,3)}</button>)}</div>;
}
