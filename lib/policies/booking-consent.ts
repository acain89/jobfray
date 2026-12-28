/** Versioned agreement; historical releases remain available for existing payment recovery. */
export const BOOKING_POLICIES = Object.freeze({
 terms: "jf-terms-v5-2026-12-27",
 privacy: "jf-privacy-v4-2026-12-21",
 cancellationRefund: "jf-cancellation-refund-v3-2026-12-27",
 consent: "jf-booking-consent-v4-2026-12-27",
});
export const BOOKING_CONSENT_TEXT = "I agree to JobFray's Terms of Service and Cancellation & Refund Policy.";
export const BOOKING_POLICY_HREF = "/terms/versions/2026-12-27";
/** Append future releases; never replace the terms or evidence for an earlier release. */
export const BOOKING_POLICY_RELEASES = Object.freeze([
 {versions:BOOKING_POLICIES,statement:BOOKING_CONSENT_TEXT,href:BOOKING_POLICY_HREF},
 {versions:{terms:"jf-terms-v4-2026-12-21",privacy:"jf-privacy-v4-2026-12-21",cancellationRefund:"jf-cancellation-refund-v2-2026-12-09",consent:"jf-booking-consent-v3-2026-12-21"},statement:BOOKING_CONSENT_TEXT,href:"/terms/versions/2026-12-21"},
 {versions:{terms:"jf-terms-v3-2026-12-09",privacy:"jf-privacy-v3-2026-12-09",cancellationRefund:"jf-cancellation-refund-v2-2026-12-09",consent:"jf-booking-consent-v2-2026-12-09"},statement:BOOKING_CONSENT_TEXT,href:"/terms/versions/2026-12-09-r2"},
 {versions:{terms:"jf-terms-v2-2026-12-09",privacy:"jf-privacy-v2-2026-12-09",cancellationRefund:"jf-cancellation-refund-v1-2026-12-09",consent:"jf-booking-consent-v1-2026-12-09"},statement:"I agree to JobFray's Terms of Service and Cancellation & Refund Policy.",href:"/terms/versions/2026-12-09"},
]);
export function bookingAcceptance(){return {accepted:true as const,...BOOKING_POLICIES};}
