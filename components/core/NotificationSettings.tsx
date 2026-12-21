"use client";
import {useState} from "react";
import {SaveForm} from "./SaveState";
import {api} from "./api";
export function NotificationSettings({businessId,pushEnabled,onSaved}:{businessId:string;pushEnabled:boolean;onSaved:()=>void}){const [enabled,setEnabled]=useState(pushEnabled);return <SaveForm onSubmit={async()=>{await api("notification-settings",{businessId,pushEnabled:enabled});onSaved();}}><label className="check"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Push notifications for this business</label></SaveForm>;}
