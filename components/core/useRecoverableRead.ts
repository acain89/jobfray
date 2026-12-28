"use client";
import {useEffect,useState,useSyncExternalStore} from "react";
import {RecoverableRead} from "@/lib/domain/recoverable-read";
export function useRecoverableRead<T>(read:(signal:AbortSignal)=>Promise<T>){
 const [task]=useState(()=>new RecoverableRead<T>(read));
 const state=useSyncExternalStore(task.subscribe,task.snapshot,task.snapshot);
 useEffect(()=>{void task.reload();return()=>task.cancel();},[task]);
 return {...state,reload:task.reload,authenticationRequired:task.authenticationRequired};
}
