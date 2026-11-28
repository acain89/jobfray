import type { BusinessMode, FeeCents } from "./types";
import { businessMode, integer, InputError } from "./validation";

export const LEGACY_FEE_POLICY = "jobfray-platform-fees-v2-2026-11-23";
export const BOOKING_FEE_POLICY = "jobfray-booking-fee-v3-2026-11-27";
export const QUOTE_UNAVAILABLE = "Quote requests are free. The free quote workflow is temporarily unavailable. No payment is taken for requesting or accepting a quote; a fee applies only when booking an appointment.";

/** Frozen historical calculation. Never select this policy for a new request. */
export function historicalPlatformFee(mode: BusinessMode, subtotal: number | null): FeeCents {
    businessMode(mode);
    if (subtotal !== null) integer(subtotal);
    if (mode === "QUOTE" || subtotal === null) return 300;
    return subtotal <= 3000 ? 200 : subtotal <= 7500 ? 300 : subtotal <= 15099 ? 400 : 500;
}
/** New scheduled bookings only. The underlying worker price never changes the JF fee. */
export function bookingFee(mode: BusinessMode, subtotal: number | null): 300 {
    businessMode(mode);
    if (subtotal !== null) integer(subtotal);
    if (mode === "QUOTE") throw new InputError(QUOTE_UNAVAILABLE);
    return 300;
}
/** Validate the recorded policy, without applying today's policy to historical money. */
export function recordedFee(input: { mode: unknown; underlyingSubtotalCents: unknown; pricingPolicyVersion: unknown; platformFeeCents: unknown }): FeeCents {
    const mode = businessMode(input.mode), subtotal = input.underlyingSubtotalCents === null ? null : integer(input.underlyingSubtotalCents);
    const expected = input.pricingPolicyVersion === LEGACY_FEE_POLICY ? historicalPlatformFee(mode, subtotal)
        : input.pricingPolicyVersion === BOOKING_FEE_POLICY ? bookingFee(mode, subtotal) : null;
    if (expected === null || input.platformFeeCents !== expected) throw new InputError("Recorded fee does not match its immutable pricing policy");
    return expected;
}
