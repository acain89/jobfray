"use client";
import {createContext,useContext,useEffect,useState} from "react";
import type {QuoteAppointmentContext} from "@/lib/core/quotes";
import {query,appSession} from "./api";
export type AppointmentQuote=QuoteAppointmentContext&{checkout:boolean};
const Entry=createContext<{quote:AppointmentQuote|null;error:string}>({quote:null,error:""});
export function QuoteAppointmentEntry({businessId,preview,children}:{businessId:string;preview:boolean;children:React.ReactNode}){
 const [state,setState]=useState<{quote:AppointmentQuote|null;error:string}>({quote:null,error:""});
 useEffect(()=>{let active=true;const load=()=>{if(preview||location.hash!=="#quote-appointments")return;void query<AppointmentQuote>("quote-appointment-context",{businessId}).then(quote=>{if(active)setState({quote,error:""});}).catch(error=>{if(active)setState({quote:null,error:error.message});});};load();window.addEventListener("hashchange",load);return()=>{active=false;window.removeEventListener("hashchange",load);};},[businessId,preview]);
 return <Entry.Provider value={state}>{children}</Entry.Provider>;
}
export const useAppointmentQuote=()=>useContext(Entry);
export async function postQuoteTransfer(value:{action:string;ticket:string}){const {csrf}=await appSession();const form=document.createElement("form");form.method="POST";form.action="/api/quote-appointment/dispatch";const ticket=document.createElement("input");ticket.type="hidden";ticket.name="ticket";ticket.value=value.ticket;const proof=document.createElement("input");proof.type="hidden";proof.name="csrf";proof.value=csrf;form.append(ticket,proof);document.body.append(form);form.submit();}
