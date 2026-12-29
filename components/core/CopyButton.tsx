"use client";
import { useEffect, useRef, useState } from "react";
export function CopyButton({ value, children = "Copy link", compact = false }: { value: string; children?: React.ReactNode; compact?: boolean }) {
  const [copied, setCopied] = useState(false), [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), generation = useRef(0), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);
  return <span className="copy-control"><button type="button" className={(copied ? "saved-success " : "") + (compact ? "copy-compact" : "copy-button")} aria-label={compact ? copied ? "Copied!" : "Copy website address" : undefined} onClick={async () => {
    const current = ++generation.current; clearTimeout(timer.current); setFailed(false);
    try { await navigator.clipboard.writeText(value); if (!mounted.current || current !== generation.current) return; setCopied(true); timer.current = setTimeout(() => setCopied(false), 3000); }
    catch { if (mounted.current && current === generation.current) { setCopied(false); setFailed(true); } }
  }}><span className="copy-size" aria-hidden="true">{compact?"Copied!":children}</span><span className="copy-visible">{copied ? "Copied!" : compact ? <span aria-hidden="true">⧉</span> : children}</span></button><span className="visually-hidden" role="status">{copied ? "Copied!" : ""}</span>{failed && <label className="copy-fallback">Select and copy this link<input readOnly value={value} onFocus={e => e.currentTarget.select()}/></label>}</span>;
}
