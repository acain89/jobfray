"use client";
import {useId,useRef} from "react";
import {BookingFeeExplanation} from "./MarketplaceCopy";
export function BookingFeeHelp(){
 const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLButtonElement>(null),title=useId();
 const close=()=>{dialog.current?.close();opener.current?.focus();};
 return <><button type="button" className="fee-help-button" ref={opener} onClick={()=>dialog.current?.showModal()}>Why a $3 booking fee?</button><dialog className="booking-explanation" ref={dialog} aria-labelledby={title} onCancel={close} onClick={event=>{if(event.target===event.currentTarget)close();}}><h2 id={title}>Why a $3 booking fee?</h2><BookingFeeExplanation/><button type="button" autoFocus onClick={close}>Close</button></dialog></>;
}
