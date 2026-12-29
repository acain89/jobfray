import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Outbox } from "./model";
import { AppError } from "./validation";
export interface Point {
    latitude: number;
    longitude: number;
}
export interface Geocoder {
    zip(zip: string): Promise<Point>;
    address(address: string, context?: {city:string;zip:string}): Promise<Point>;
}
export class MockGeocoder implements Geocoder {
    constructor(private fixtures: Readonly<Record<string, Point>> = { "100 Test Lane, Austin, TX 78701": { latitude: 30.271, longitude: -97.743 }, "200 Customer Lane, Austin, TX 78701": { latitude: 30.272, longitude: -97.742 }, "78701": { latitude: 30.271, longitude: -97.743 }, "60601": { latitude: 41.886, longitude: -87.622 }, "10001": { latitude: 40.75, longitude: -73.997 }, "94103": { latitude: 37.773, longitude: -122.411 } }) { }
    async zip(zip: string) {
        const point = this.fixtures[zip];
        if (!point)
            throw new AppError("This ZIP is not in the local geocoding fixtures. A real geocoder is not connected.", 422);
        return point;
    }
    async address(address: string) {
        const point = this.fixtures[address];
        if (!point)
            throw new AppError("Exact address eligibility cannot be verified with the current geocoding fixtures", 422);
        return point;
    }
}
export const EARTH_RADIUS_MILES = 3958.7613;
export function distanceMiles(a: Point, b: Point): number {
    const rad = (n: number) => n * Math.PI / 180, dlat = rad(b.latitude - a.latitude), dlon = rad(b.longitude - a.longitude);
    const h = Math.sin(dlat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dlon / 2) ** 2;
    return EARTH_RADIUS_MILES * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export interface PaymentIntent {
    policyDisclosureVersion?:string;
    pricingPolicyVersion?: string;
    mode?: import("./model").BusinessMode;
    underlyingSubtotalCents?: number | null;
    id: string;
    requestId: string;
    amountCents: number;
    currency: "USD";
    idempotencyKey: string;
    checkoutUrl?: string;
    /** Stable absolute provider deadline, preserved across idempotent creation retries. */
    providerExpiresAt?: number;
    /** Frozen, non-secret provider request. Never rebuild an uncertain POST with new parameters. */
    providerParameters?: Record<string,string>;
    providerApiVersion?: string;
    providerAccount?: string;
    providerLive?: boolean;
}
export interface VerifiedPayment {
    eventId: string;
    intentId: string;
    paymentId: string;
    requestId: string;
    amountCents: number;
    currency: "USD";
    /** Verified provider charge occurrence, not webhook delivery time. */
    occurredAt?: string;
}
export type CheckoutInput = Omit<PaymentIntent,"id">;
export interface CheckoutState {status:string;paid:boolean;checkoutUrl?:string;paymentPending?:boolean}
export interface PaymentAdapter {
    prepare?(input:CheckoutInput):CheckoutInput;
    inspect?(id:string,input:CheckoutInput):Promise<CheckoutState>;
    findCheckout?(input:CheckoutInput,startedAt:string):Promise<PaymentIntent|null>;
    paid?(id:string,eventId?:string):Promise<VerifiedPayment>;
    status?(id:string):Promise<{status:string;paid:boolean}>;
    expire?(id:string,idempotencyKey?:string):Promise<void>;
    create(input: Omit<PaymentIntent, "id">): Promise<PaymentIntent>;
    verify(payload: string, signature: string): VerifiedPayment | Promise<VerifiedPayment>;
}
/** Test adapter only. Signing material is never exposed to the browser. No financial operation. */
export class MockPaymentAdapter implements PaymentAdapter {
    readonly statuses=new Map<string,{status:string;paid:boolean}>();
    readonly checkouts=new Map<string,PaymentIntent>();
    readonly payments=new Map<string,VerifiedPayment>();
    async inspect(id:string,input:CheckoutInput){const s=this.checkouts.get(id);if(!s||s.requestId!==input.requestId||s.amountCents!==input.amountCents)throw new AppError("Mock checkout mismatch",403);return this.status(id);}
    async findCheckout(input:CheckoutInput){return [...this.checkouts.values()].find(s=>s.requestId===input.requestId)??null;}
    async paid(id:string){const event=this.payments.get(id);if(!event)throw new AppError("Mock payment not settled",409);return event;}
    async status(id:string){return this.statuses.get(id)??{status:"open",paid:false};}
    async expire(id:string){const status=await this.status(id);if(status.paid)throw new AppError("Payment already completed",409);this.statuses.set(id,{status:"expired",paid:false});}
    constructor(private key: string) {
        if (key.length < 32)
            throw new Error("Mock signing key too short");
    }
    async create(input: Omit<PaymentIntent, "id">): Promise<PaymentIntent> { const intent={ ...input, id: "mock_" + createHmac("sha256", this.key).update(input.idempotencyKey).digest("hex") };this.checkouts.set(intent.id,intent);return intent; }
    signed(event: VerifiedPayment) { const payload = JSON.stringify(event); return { payload, signature: createHmac("sha256", this.key).update(payload).digest("hex") }; }
    verify(payload: string, signature: string): VerifiedPayment {
        const expected = Buffer.from(createHmac("sha256", this.key).update(payload).digest("hex"), "hex"), received = Buffer.from(signature, "hex");
        if (received.length !== expected.length || !timingSafeEqual(received, expected))
            throw new AppError("Unverified payment event", 403);
        const event = JSON.parse(payload) as VerifiedPayment;
        if (typeof event.eventId !== "string" || !event.eventId.trim() || event.eventId.length > 150 || typeof event.intentId !== "string" || !event.intentId || typeof event.paymentId !== "string" || !event.paymentId || typeof event.requestId !== "string" || !Number.isSafeInteger(event.amountCents) || event.amountCents < 0 || event.currency !== "USD")
            throw new AppError("Invalid payment event");
        return event;
    }
    /** Signing an injected event does not change the independently controlled provider status fixture. */
    event(intent: PaymentIntent) { const event:VerifiedPayment={ eventId: randomUUID(), intentId: intent.id, paymentId: "mock_charge_" + intent.id, requestId: intent.requestId, amountCents: intent.amountCents, currency: "USD" };this.payments.set(intent.id,event);return this.signed(event); }
}
export interface DeliveryContext {confirmationDetails?:string;shouldYield?:()=>boolean}
export interface NotificationTransport {
    send(item: Outbox,context?:DeliveryContext): Promise<void|{providerId:string}>;
}
export class MockNotificationTransport implements NotificationTransport {
    readonly delivered = new Map<string, Outbox>();
    fail = false;
    async send(item: Outbox) {
        if (this.fail)
            throw new Error("Mock delivery unavailable");
        this.delivered.set(item.key, structuredClone(item));
    }
}
