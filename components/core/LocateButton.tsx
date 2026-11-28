"use client";
import { useState } from "react";
export function LocateButton() {
    const [message, setMessage] = useState("");
    return <div><button type="button" onClick={event => {
            if (!navigator.geolocation) {
                setMessage("Location is not supported; enter a ZIP code.");
                return;
            }
            setMessage("Requesting your permission...");
            const form=event.currentTarget.closest("form"), values=form?new URLSearchParams([...new FormData(form)].filter((entry):entry is [string,string]=>typeof entry[1]==="string")):new URLSearchParams();
            navigator.geolocation.getCurrentPosition(position => { const url = new URL("/find",window.location.origin); for(const [key,value] of values)url.searchParams.set(key,value); url.searchParams.delete("zip"); url.searchParams.delete("after"); url.searchParams.set("lat", position.coords.latitude.toFixed(2)); url.searchParams.set("lon", position.coords.longitude.toFixed(2)); window.location.assign(url.pathname + url.search); }, () => setMessage("Location was not shared. You can search using a ZIP code."), { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
        }}>Use my location</button><p role="status">{message}</p></div>;
}
