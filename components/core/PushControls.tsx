"use client";
import { useState,useSyncExternalStore } from "react";
import { api } from "./api";
import { readyJobFrayWorker } from "@/lib/pwa";
export function PushControls({ businessId, publicKey }: {
    businessId: string;
    publicKey: string;
}) {
    const permissionStatus=useSyncExternalStore(listener=>{window.addEventListener("focus",listener);return()=>window.removeEventListener("focus",listener);},()=>typeof Notification==="undefined"||!("PushManager" in window)?"unsupported":Notification.permission,()=>"unknown");
    const [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
    const change = async (enable: boolean) => {
        if (busy)
            return;
        setBusy(true);
        try {
            if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
                throw new Error("Push is unavailable in this browser.");
            // Safari requires the permission request directly in the user's click,
            // before waiting for worker activation or any other asynchronous work.
            const permission = enable ? Notification.requestPermission() : null;
            const registration = await readyJobFrayWorker();
            if (enable) {
                if (await permission !== "granted")
                    throw new Error("Notification permission was not granted.");
                let subscription = await registration.pushManager.getSubscription();
                if (!subscription) {
                    const raw = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/"));
                    const key = Uint8Array.from(raw, c => c.charCodeAt(0));
                    subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
                }
                await api("push-subscribe", { businessId, subscription: subscription.toJSON() });
                setMessage("Notifications enabled on this device.");
            }
            else {
                await api("push-unsubscribe");
                await (await registration.pushManager.getSubscription())?.unsubscribe();
                setMessage("Notifications disabled on this device.");
            }
        }
        catch (error) {
            setMessage((error as Error).message);
        }
        finally {
            setBusy(false);
        }
    };
    if (!publicKey)
        return <div><p role="status">Notification permission: {permissionStatus}. {permissionStatus==="denied"?"You can change permission in browser settings.":""}</p><p>Optional device notifications are not configured. Email remains enabled.</p></div>;
    return <div className="stack"><p>Notification permission: {permissionStatus}. {permissionStatus==="denied"?"Change permission in browser settings to enroll.":""}</p><button type="button" disabled={busy||permissionStatus==="denied"||permissionStatus==="unsupported"} onClick={() => void change(true)}>Enable notifications on this device</button><button type="button" disabled={busy} onClick={() => void change(false)}>Disable notifications on this device</button><p role="status">{message}</p></div>;
}
