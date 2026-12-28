"use client";
import {CalendarRequests,CalendarRateError} from "@/lib/domain/calendar-requests";
import {appSession,readApplicationResponse} from "./api";
const requests=new CalendarRequests();
export async function fetchAvailability(url:string,signal:AbortSignal,headers:Record<string,string>={},privateRead=false){
 await appSession();
 if(signal.aborted)throw new DOMException("Aborted","AbortError");
 return requests.read(JSON.stringify([url,headers,privateRead?crypto.randomUUID():"public"]),async sharedSignal=>{let response:Response;try{response=await fetch(url,{cache:"no-store",signal:sharedSignal,headers});}catch(error){if(sharedSignal.aborted)throw error;throw Error("Unable to connect. Please try again.");}if(response.status===429)throw new CalendarRateError();return readApplicationResponse(response);},signal,privateRead);
}
