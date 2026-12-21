import {SERVICE_CATEGORIES,isServiceCategory} from "@/lib/domain/service-categories";
import type {ChangeEvent} from "react";
export function ServiceTypeSelect({value,onChange,name="category"}:{value:string;onChange?:(value:string)=>void;name?:string}){
 const selected=isServiceCategory(value)?value:"";
 return <label>Service type<select key={onChange?undefined:selected} name={name} required {...(onChange?{value:selected,onChange:(event:ChangeEvent<HTMLSelectElement>)=>onChange(event.target.value)}:{defaultValue:selected})}><option value="" disabled>Choose a service type</option>{SERVICE_CATEGORIES.map(category=><option key={category.id} value={category.id}>{category.label}</option>)}</select></label>;
}
