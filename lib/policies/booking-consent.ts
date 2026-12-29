/** Versioned agreement; historical releases remain available for existing payment recovery. */
const PREVIOUS_POLICIES = Object.freeze({
 terms: "jf-terms-v5-2026-12-27",
 privacy: "jf-privacy-v4-2026-12-21",
 cancellationRefund: "jf-cancellation-refund-v3-2026-12-27",
 consent: "jf-booking-consent-v4-2026-12-27",
});
const DECEMBER_28_POLICIES = Object.freeze({terms:"jf-terms-v6-2026-12-28",privacy:"jf-privacy-v5-2026-12-28",cancellationRefund:"jf-cancellation-refund-v3-2026-12-27",consent:"jf-booking-consent-v5-2026-12-28"});
export const CURRENT_BOOKING_POLICIES = Object.freeze({...DECEMBER_28_POLICIES,terms:"jf-terms-v7-2026-12-29",consent:"jf-booking-consent-v6-2026-12-29"});
/** Compile the reader checkpoint with previous; keep this setting identical at build and runtime. */
const configuredWriter=process.env.NEXT_PUBLIC_JOBFRAY_POLICY_WRITER;
if(configuredWriter!==undefined&&!["current","previous"].includes(configuredWriter))throw new Error("Invalid policy writer checkpoint");
const previousWriter=configuredWriter==="previous";
export const BOOKING_POLICIES=previousWriter?PREVIOUS_POLICIES:CURRENT_BOOKING_POLICIES;
export const BOOKING_CONSENT_TEXT = "I agree to JobFray's Terms of Service and Cancellation & Refund Policy.";
export const BOOKING_POLICY_HREF = previousWriter?"/terms/versions/2026-12-27":"/terms/versions/2026-12-29";
/** Append future releases; never replace the terms or evidence for an earlier release. */
export const BOOKING_POLICY_RELEASES = Object.freeze([
 {versions:CURRENT_BOOKING_POLICIES,statement:BOOKING_CONSENT_TEXT,href:"/terms/versions/2026-12-29"},
 {versions:DECEMBER_28_POLICIES,statement:BOOKING_CONSENT_TEXT,href:"/terms/versions/2026-12-28"},
 {versions:PREVIOUS_POLICIES,statement:BOOKING_CONSENT_TEXT,href:"/terms/versions/2026-12-27"},
 {versions:{terms:"jf-terms-v4-2026-12-21",privacy:"jf-privacy-v4-2026-12-21",cancellationRefund:"jf-cancellation-refund-v2-2026-12-09",consent:"jf-booking-consent-v3-2026-12-21"},statement:BOOKING_CONSENT_TEXT,href:"/terms/versions/2026-12-21"},
 {versions:{terms:"jf-terms-v3-2026-12-09",privacy:"jf-privacy-v3-2026-12-09",cancellationRefund:"jf-cancellation-refund-v2-2026-12-09",consent:"jf-booking-consent-v2-2026-12-09"},statement:BOOKING_CONSENT_TEXT,href:"/terms/versions/2026-12-09-r2"},
 {versions:{terms:"jf-terms-v2-2026-12-09",privacy:"jf-privacy-v2-2026-12-09",cancellationRefund:"jf-cancellation-refund-v1-2026-12-09",consent:"jf-booking-consent-v1-2026-12-09"},statement:"I agree to JobFray's Terms of Service and Cancellation & Refund Policy.",href:"/terms/versions/2026-12-09"},
]);
export function bookingAcceptance(){return {accepted:true as const,...BOOKING_POLICIES};}
