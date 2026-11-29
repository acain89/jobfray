"use client";
import {useRef,useState,type InputHTMLAttributes,type ChangeEvent} from "react";
/** Empty editing state is local; only finite values reach the owning form/autosaver. */
export function NumericInput({value,defaultValue,onChange,onFocus,onBlur,inputMode,step,min,...props}:InputHTMLAttributes<HTMLInputElement>) {
 const [editing,setEditing]=useState(false),[text,setText]=useState(String(value??defaultValue??""));
 const lastValid=useRef(String(value??defaultValue??""));
 return <input {...props} type="number" min={min} step={step} inputMode={inputMode??(step!==undefined&&step!==1&&step!=="1"?"decimal":"numeric")} value={editing||value===undefined?text:String(value??"")} onFocus={e=>{setEditing(true);setText(e.target.value!==""&&Number(e.target.value)===0?"":e.target.value);onFocus?.(e);}} onChange={e=>{setText(e.target.value);if(e.target.value!==""&&Number.isFinite(e.target.valueAsNumber)&&e.target.validity.valid){lastValid.current=e.target.value;onChange?.(e);}}} onBlur={e=>{if(e.target.value!==""&&!e.target.validity.valid){onBlur?.(e);return;}if(e.target.value===""){const restored=min===undefined||Number(min)<=0?"0":String(value??lastValid.current);e.target.value=restored;setText(restored);if(restored!==""&&Number.isFinite(Number(restored)))onChange?.(e as unknown as ChangeEvent<HTMLInputElement>);}setEditing(false);onBlur?.(e);}}/>;
}
