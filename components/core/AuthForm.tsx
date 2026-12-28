"use client";
import {AccountDeletion} from "./AccountDeletion";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { validEntryContext, onboardingContextKey, type BusinessEntryContext } from "@/lib/marketing";
import { api, appSession } from "./api";
import { newPasswordError, PASSWORD_HINT, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, NEW_PASSWORD_PATTERN } from "@/lib/domain/password";
type AuthMode = "login" | "register" | "recover" | "verify-email" | "reset-password";
export function AuthForm({ mode, entryLabel, entry }: { mode: AuthMode; entryLabel?: string; entry?: BusinessEntryContext }) {
  const router = useRouter();
  const [message, setMessage] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [ready, setReady] = useState(false), [connectionFailed, setConnectionFailed] = useState(false), [token, setToken] = useState(""), [fromLink, setFromLink] = useState(false);
  const [stage, setStage] = useState<"form" | "inbox" | "verified" | "reset">("form");
  const heading = useRef<HTMLHeadingElement>(null);
  const pendingToken = useRef("");
  const connect = async () => {
    setConnectionFailed(false); setError(""); setReady(false);
    try { const session = await appSession(); if (!session.available) throw new Error("JobFray is temporarily unavailable. Please try again shortly."); if (pendingToken.current) { setToken(pendingToken.current); setFromLink(true); } setReady(true); }
    catch (failure) { setConnectionFailed(true); setError(failure instanceof Error ? failure.message : "Unable to connect. Check your connection and try again."); }
  };
  useEffect(() => {
    let active = true;
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (value) { pendingToken.current = value; history.replaceState(null, "", window.location.pathname); }
    void appSession().then(session => { if (!active) return; if (!session.available) throw new Error("JobFray is temporarily unavailable. Please try again shortly."); if (pendingToken.current) { setToken(pendingToken.current); setFromLink(true); } setReady(true); }).catch(failure => { if (active) { setConnectionFailed(true); setError(failure instanceof Error ? failure.message : "Unable to connect. Check your connection and try again."); } });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (stage !== "form") heading.current?.focus(); }, [stage]);
  const title = mode === "login" ? "Welcome back." : mode === "register" ? "Create your free account." : mode === "recover" ? "Reset your password." : mode === "verify-email" ? "Verify your email." : "Choose a new password.";
  return <section className="auth-panel">
    <p className="eyebrow">{mode === "register" && entryLabel ? entryLabel : "JobFray"}</p>
    {stage !== "form" ? <div className="auth-next-step" role="status">
      <h1 ref={heading} tabIndex={-1}>{stage === "inbox" ? "Check your email." : stage === "verified" ? "Email verified." : "Password updated."}</h1>
      {stage === "inbox" ? <><p>{message}</p><p>{mode === "register" ? "Open the JobFray verification email to continue setting up your Website." : "Open your recovery email and follow its secure link to choose a new password."}</p><p>Check your spam or junk folder if it has not arrived. Already verified? You can sign in below.</p></> : <p>{stage === "verified" ? "Your account is ready. Sign in to start your Website." : "Sign in with your new password."}</p>}
      <Link className="button" href="/login">Sign in</Link>
      {stage === "inbox" && <button type="button" className="text-button" onClick={() => { setStage("form"); setMessage(""); }}>Check or change your email</button>}
    </div> : <><h1>{title}</h1><p>{mode === "register" ? "No card required. A free Website for what you do." : mode === "login" ? "Your Website, Quotes, and Appointments, all in one place." : "Secure access to your JobFray account."}</p>
      <form className="stack" method="post" onInvalid={event => { const input = event.target; if (input instanceof HTMLInputElement) setError(input.name === "password" && mode !== "login" ? newPasswordError(input.value)??PASSWORD_HINT : input.type === "email" ? "Enter a valid email address." : input.name==="password"?"Enter your password.":input.name==="email"?"Enter a valid email address.":"Enter the verification token."); }} onSubmit={async event => {
        event.preventDefault(); const form = event.currentTarget;
        if (!ready) { setError("Connect to JobFray before submitting. Select Try connection again below."); return; }
        setBusy(true); setError(""); setMessage(""); const fields = new FormData(form);
        try {
          let selectedEntry = entry;
          if (mode === "register" && !selectedEntry) { try { selectedEntry = validEntryContext(sessionStorage.getItem(onboardingContextKey)); } catch { /* The URL remains the compatibility fallback. */ } }
          const result = await api<{ message?: string }>(mode, { email: fields.get("email"), password: fields.get("password"), token, ...(mode === "register" && selectedEntry ? { entry: selectedEntry } : {}) });
          if (mode === "login") router.push("/dashboard");
          else { form.reset(); setMessage(result.message ?? "Your request was received."); setStage(mode === "verify-email" ? "verified" : mode === "reset-password" ? "reset" : "inbox"); }
        } catch (failure) { setError(failure instanceof Error ? failure.message : "Your request could not be completed. Please try again."); }
        finally { setBusy(false); }
      }}>
        {["login", "register", "recover"].includes(mode) && <label htmlFor="auth-email">Email<input id="auth-email" name="email" type="email" autoComplete="email" required maxLength={254} aria-describedby={error ? "auth-error" : undefined}/></label>}
        {["login", "register", "reset-password"].includes(mode) && <div><label htmlFor="auth-password">Password</label><input id="auth-password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? 1 : PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} pattern={mode === "login" ? undefined : NEW_PASSWORD_PATTERN} required aria-describedby={mode !== "login" ? "auth-password-help" : undefined}/>{mode !== "login" && <p id="auth-password-help" className="field-help">{PASSWORD_HINT}</p>}</div>}
        {["verify-email", "reset-password"].includes(mode) && !fromLink && <label htmlFor="auth-token">Verification token<input id="auth-token" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" required/></label>}
        <button className="button" disabled={busy || !ready}>{busy ? "Please wait..." : !ready ? "Connecting securely..." : mode === "login" ? "Sign in" : mode === "register" ? "Create free account" : mode === "recover" ? "Send recovery instructions" : mode === "verify-email" ? "Verify email" : "Save new password"}</button>
        {error && <p id="auth-error" role="alert" className="error-text">{error}</p>}
      </form>
      <noscript><p>Enable JavaScript in your browser to use your account securely.</p></noscript>
    </>}
    {connectionFailed && <button type="button" className="text-button" onClick={() => void connect()}>Try connection again</button>}
    {(mode==="register"||mode==="login")&&<details><summary>Delete an unfinished account</summary><AccountDeletion unverified/></details>}
    <div className="auth-links">{mode !== "login" && <Link href="/login">Sign in</Link>}{mode !== "register" && <Link href="/register">Create an account</Link>}{mode === "login" && <Link href="/recover">Forgot password?</Link>}</div>
  </section>;
}
