"use client";
import { useEffect } from "react";
import { onboardingContextKey, type BusinessEntryContext } from "@/lib/marketing";
/** Tab-local intent for future onboarding; never an account type or authority assertion. */
export function RegistrationContext({ entry }: { entry?: BusinessEntryContext }) {
  useEffect(() => {
    if (!entry) return;
    try { sessionStorage.setItem(onboardingContextKey, entry); }
    catch { /* Registration still works; the selected context remains in the URL. */ }
  }, [entry]);
  return null;
}
