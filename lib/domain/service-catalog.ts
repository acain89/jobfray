import { integer, keys, record, InputError } from "./validation";
/** Active service prices. Legacy pricing unions remain solely for historical compatibility. */
export type ServicePrice = { kind: "FIXED"; cents: number } | { kind: "ESTIMATED"; minimumCents: number; maximumCents: number } | { kind: "QUOTE_REQUIRED" };
export function servicePrice(input: unknown): ServicePrice {
    const p = record(input);
    if (p.kind === "QUOTE_REQUIRED") { keys(p, ["kind"]); return { kind: "QUOTE_REQUIRED" }; }
    if (p.kind === "FIXED") { keys(p, ["kind", "cents"]); return { kind: "FIXED", cents: integer(p.cents) }; }
    if (p.kind === "ESTIMATED") {
        keys(p, ["kind", "minimumCents", "maximumCents"]);
        const minimumCents = integer(p.minimumCents), maximumCents = integer(p.maximumCents);
        if (maximumCents <= minimumCents) throw new InputError("Estimated maximum must be greater than minimum");
        return { kind: "ESTIMATED", minimumCents, maximumCents };
    }
    throw new InputError("Choose fixed price, estimated price range or custom quote required");
}
export function servicePriceLabel(price: ServicePrice): string {
    const usd = (cents: number) => "$" + (cents / 100).toFixed(2);
    return price.kind === "FIXED" ? `Fixed service price: ${usd(price.cents)}; pay the worker directly`
        : price.kind === "ESTIMATED" ? `Estimated service price: ${usd(price.minimumCents)} - ${usd(price.maximumCents)}; not a guaranteed fixed price. Agree the final price with the worker and pay them directly`
        : "Custom quote required. Request and receive a quote for free. A separate $3 fee applies only when booking an appointment";
}
