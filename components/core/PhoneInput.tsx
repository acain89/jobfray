"use client";
import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";
import { formatPhone } from "@/lib/domain/presentation";
export function PhoneInput({ value, onChange, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const input = useRef<HTMLInputElement>(null), caret = useRef<number | null>(null);
  useLayoutEffect(() => { if (caret.current !== null && document.activeElement === input.current) input.current?.setSelectionRange(caret.current, caret.current); caret.current = null; });
  return <input {...props} defaultValue={props.defaultValue===undefined?undefined:formatPhone(String(props.defaultValue))} ref={input} value={value === undefined ? undefined : formatPhone(String(value))} type="tel" inputMode="tel" autoComplete={props.autoComplete ?? "tel-national"} onKeyDown={event=>{props.onKeyDown?.(event);const f=event.currentTarget,p=f.selectionStart;if(event.defaultPrevented||p===null||p!==f.selectionEnd)return;if(event.key==="Backspace"&&p>0&&!/\d/.test(f.value[p-1]!)){let start=p-1;while(start>0&&!/\d/.test(f.value[start]!))start--;f.setSelectionRange(start,p);}else if(event.key==="Delete"&&p<f.value.length&&!/\d/.test(f.value[p]!)){let end=p;while(end<f.value.length&&!/\d/.test(f.value[end]!))end++;f.setSelectionRange(p,Math.min(f.value.length,end+1));}}} onChange={event => {
    const field = event.currentTarget, raw = field.value, position = field.selectionStart ?? raw.length;
    const digitsBefore = Math.max(0,raw.slice(0, position).replace(/\D/g, "").length-(/^1\d{10}$/.test(raw.replace(/\D/g,""))?1:0));
    const formatted = formatPhone(raw);
    let next = 0, seen = 0;
    while (next < formatted.length && seen < digitsBefore) { if (/\d/.test(formatted[next]!)) seen++; next++; }
    caret.current = position === raw.length ? formatted.length : next;
    field.value = formatted;field.setSelectionRange(caret.current,caret.current);onChange?.(event);
  }}/>;
}
