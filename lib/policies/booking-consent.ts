/** Versioned agreement only; the booking fee and cancellation rules are unchanged. */
export const BOOKING_POLICIES = Object.freeze({
 terms: "jf-terms-v2-2026-12-09",
 privacy: "jf-privacy-v2-2026-12-09",
 cancellationRefund: "jf-cancellation-refund-v1-2026-12-09",
 consent: "jf-booking-consent-v1-2026-12-09",
});
export const BOOKING_CONSENT_TEXT = "I agree to JobFray's Terms of Service and Cancellation & Refund Policy.";
export const BOOKING_POLICY_HREF = "/terms/versions/2026-12-09";
/** Append future releases; never replace the terms or evidence for an earlier release. */
export const BOOKING_POLICY_RELEASES = Object.freeze([{versions:BOOKING_POLICIES,statement:BOOKING_CONSENT_TEXT,href:BOOKING_POLICY_HREF}]);
export function bookingAcceptance(){return {accepted:true as const,...BOOKING_POLICIES};}
