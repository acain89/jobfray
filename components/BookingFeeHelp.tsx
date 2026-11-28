import Link from "next/link";
/** Opens separately so an in-progress quote or appointment keeps its entered information. */
export function BookingFeeHelp() {
  return <Link href="/booking-fee" target="_blank" rel="noopener noreferrer">Why a $3 booking fee? <span className="sr-only">(opens in a new tab)</span></Link>;
}
