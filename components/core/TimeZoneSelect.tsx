import {setupTimeZoneLabel} from "@/lib/domain/onboarding";
import type {ChangeEvent} from "react";
const zones=["America/New_York","America/Chicago","America/Denver","America/Phoenix","America/Los_Angeles","America/Anchorage","Pacific/Honolulu","UTC"];
export function TimeZoneSelect({value,onChange}:{value:string;onChange?:(value:string)=>void}){
 return <label>Time zone<select key={onChange?undefined:value} name="timeZone" aria-label="Time zone" required {...(onChange?{value,onChange:(event:ChangeEvent<HTMLSelectElement>)=>onChange(event.target.value)}:{defaultValue:value})}>{[...new Set([value,...zones])].map(zone=><option key={zone} value={zone}>{setupTimeZoneLabel(zone)} ({zone.split("/").at(-1)?.replaceAll("_"," ")})</option>)}</select></label>;
}
