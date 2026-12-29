"use client";
import { useId, useState, type InputHTMLAttributes } from "react";
export function PasswordInput({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const [visible, setVisible] = useState(false), generatedId=useId(),id=props.id??generatedId;
  return <div className="password-field"><label htmlFor={id}>{label}</label><div className="password-control"><input autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} id={id} type={visible ? "text" : "password"}/><button type="button" aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()} aria-pressed={visible} onClick={() => setVisible(v => !v)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8"/>{visible && <path d="m3 3 18 18" stroke="currentColor" strokeWidth="1.8"/>}</svg></button></div></div>;
}
