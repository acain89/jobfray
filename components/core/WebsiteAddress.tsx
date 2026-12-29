"use client";
import { useEffect, useState } from "react";
import { query } from "./api";
import { CopyButton } from "./CopyButton";
export function WebsiteAddress({ value, onChange, locked = false, url }: { value: string; onChange: (value: string) => void; locked?: boolean; url?: string }) {
  const [status, setStatus] = useState<{ value: string; state: string }>({ value: "", state: "" });
  useEffect(() => {
    if (locked || !value || !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(value)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      query<{available:boolean}>("slug-availability", {slug:value}, controller.signal).then(result => {
        if (!controller.signal.aborted) setStatus({value,state:result.available ? "Available" : "This address is unavailable."});
      }).catch(() => {if (!controller.signal.aborted) setStatus({value,state:"Unable to check. Please try again."});});
    }, 400);
    return () => {clearTimeout(timer);controller.abort();};
  }, [value, locked]);
    if (locked) return <div className="locked-address"><strong>Website address <LockIcon/></strong><span className="share-url">{url ?? `https://${value}.jobfray.com`}</span><CopyButton value={url ?? `https://${value}.jobfray.com`} compact/><small>This website address is permanent and cannot be changed.</small></div>;
  return <div><label>Website address<input required minLength={3} maxLength={40} value={value} spellCheck={false} autoCorrect="off" autoCapitalize="none" autoComplete="off" onChange={e => onChange(e.target.value.toLowerCase())}/></label><p className="permanent-warning"><LockIcon/><strong>Choose carefully. Once published, your website address cannot be changed.</strong></p><p role="status" className={status.value === value && status.state === "Available" ? "availability-success" : "field-help"}>{status.value === value ? status.state === "Available" ? "✓ Available" : status.state : value && !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(value) ? "Use 3–40 lowercase letters, numbers, or hyphens." : value ? "Checking availability…" : ""}</p></div>;
}

function LockIcon(){return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" focusable="false"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>;}
