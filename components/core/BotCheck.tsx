"use client";
import Script from "next/script";
import { useEffect,useRef,useState } from "react";
import { appSession } from "./api";
interface WidgetAPI {render(node:HTMLElement,options:Record<string,unknown>):string;remove(id:string):void}
declare global {interface Window {turnstile?:WidgetAPI}}
export function BotCheck({onToken,reset,action="booking"}:{action?:"booking"|"quote";onToken:(token:string)=>void;reset:number}){
 const node=useRef<HTMLDivElement>(null),[config,setConfig]=useState<{required:boolean;siteKey:string|null}|null>(null),[ready,setReady]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let live=true;void appSession().then(v=>{if(live)setConfig(v.bot??{required:true,siteKey:null});}).catch(()=>{if(live)setError("Security check is unavailable. Reload to retry.");});return()=>{live=false;};},[]);
 useEffect(()=>{if(!config?.required||!config.siteKey||!ready||!node.current||!window.turnstile)return;const api=window.turnstile;let id:string;try{id=api.render(node.current,{sitekey:config.siteKey,action,appearance:"interaction-only",size:"flexible",callback:(value:string)=>{setError("");onToken(value);},"expired-callback":()=>onToken(""),"error-callback":()=>{onToken("");setError("Security check failed. Please retry.");}});}catch{queueMicrotask(()=>setError("Security check is unavailable. Reload to retry."));return;}return()=>api.remove(id);},[config,ready,onToken,reset,action]);
 return <div role="group" aria-label="Security check">{config?.required&&config.siteKey&&<><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={()=>setReady(true)} onError={()=>setError("Security check is unavailable. Reload to retry.")}/><div ref={node}/></>}{config?.required&&!config.siteKey&&<p role="status">Security verification is not configured. Requests remain unavailable.</p>}{error&&<p role="alert">{error}</p>}</div>;
}
