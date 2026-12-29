import type { ServicePrice } from "../domain/service-catalog";
import type { OnboardingRecord } from "../domain/onboarding";
import type { BusinessMode, Fulfillment, CheckoutSnapshot } from "../domain/types";
export type { BusinessMode, Fulfillment };
export interface Account {
    deletedAt?: string;
    onboarding?: OnboardingRecord;
    id: string;
    email: string;
    passwordHash: string;
    verifiedAt: string | null;
    createdAt: string;
    retiredEmail?:string;
}
export interface Session {
    id: string;
    accountId: string;
    tokenHash: string;
    csrf: string;
    expiresAt: string;
}
export interface Token {
    id: string;
    hash: string;
    purpose: "VERIFY_EMAIL" | "RESET_PASSWORD" | "REQUEST_CAPABILITY";
    subject: string;
    expiresAt: string;
    attempts: number;
    usedAt: string | null;
    context: string;
}
export interface Theme {
    componentColor?: string;
    page: number;
    components: number;
    trim: number;
    button: "ROUND" | "SOFT" | "SQUARE";
    letters: number;
}
export interface WebsiteContent {
    logoScreening?:1;
    logo?: string | null;
    headline: string;
    description: string;
    gallery: string[];
    testimonials: {
        name: string;
        text: string;
        genuine: boolean;
    }[];
    theme: Theme;
}
export interface LegacyScheduling {adoptedAt:string;services:{offeringId:string;resourceId:string|null;durationMinutes:number;bufferBefore:number;bufferAfter:number;noticeMinutes:number}[]}
export interface Business {
    schedulingLegacy?:LegacyScheduling;
    maximumTravelMiles?:number;
    schedulingResourceId?:string;
    storefrontHours?:Hours;
    publicGeography?:import("./public-geography").PublicGeography;
    workerOnboardingVersion?:2;
    workerName?:string;
    declarations?:import("../domain/declarations").Declarations;
    id: string;
    ownerId: string;
    slug: string;
    name: string;
    category: string;
    description: string;
    email: string;
    phone: string;
    address: string;
    addressPublic: boolean;
    city: string;
    zip: string;
    latitude: number;
    longitude: number;
    discoveryPoint?: {
        latitude: number;
        longitude: number;
    };
    timeZone: string;
    modes: BusinessMode[];
    directory: boolean;
    status: "DRAFT" | "PUBLISHED" | "SUSPENDED";
    revision: number;
    draft: WebsiteContent;
    published: WebsiteContent | null;
    pushEnabled: boolean;
    suspensionReason: string | null;
}
export interface Window {
    start: number;
    end: number;
}
export interface AppointmentDay {first:number;count:number;spacing:number}
export interface AppointmentStarts {version:1;weekly:Record<string,AppointmentDay>;noticeMinutes:number}
export interface Hours {
    startIntervalMinutes?:number;
    appointments?:AppointmentStarts;
    weekly: Record<string, Window[]>;
    exceptions: Record<string, Window[]>;
    blocked: {
        start: string;
        end: string;
    }[];
}
export interface Resource {
    id: string;
    businessId: string;
    name: string;
    capacity: number;
    hours: Hours;
}
export type Price = ServicePrice | {
    kind: "VARIABLE";
} | {
    kind: "FIXED" | "STARTING" | "PER_PERSON" | "PER_NIGHT" | "HOURLY" | "DAILY" | "FREE";
    cents: number;
};
interface ConfigBase {
    fulfillments: Fulfillment[];
    radiusMiles: number;
    price: Price;
}
export type ModeConfig = ConfigBase & ({
    mode: "QUOTE";
} | {
    mode: "SERVICE";
    durationMinutes: number;
    bufferBefore: number;
    bufferAfter: number;
    noticeMinutes: number;
} | {
    mode: "RENTAL";
    minimumUnits: number;
    turnaroundMinutes: number;
    noticeMinutes: number;
} | {
    mode: "RESERVATION";
    capacityUnit: "SPACE" | "PERSON";
    interval: "SLOT" | "MULTIDAY";
    slotMinutes: number;
    minimumParty: number;
    maximumParty: number;
    noticeMinutes: number;
    arrivalInstructions: string;
});
export interface Offering {
    catalogVersion?: 2;
    id: string;
    businessId: string;
    name: string;
    description: string;
    photos: string[];
    active: boolean;
    resourceId: string | null;
    configurations: ModeConfig[];
}
export interface Contact {
    email?:string;
    name: string;
    phone: string;
    address: string;
    notes: string;
}
export interface Selection {
    businessId: string;
    offeringId: string;
    mode: BusinessMode;
    fulfillment: Fulfillment;
    quantity: number;
    partySize: number;
    startLocal: string;
    endLocal: string;
    ambiguity: "REJECT" | "EARLIER" | "LATER";
    endAmbiguity?: "REJECT" | "EARLIER" | "LATER";
    contact: Contact;
    photos: string[];
}
export type RequestStatus = "PENDING_PAYMENT" | "CONFIRMED" | "DELIVERED" | "EXPIRED" | "RELEASED" | "REFUND_REQUIRED";
export interface RequestRecord {
    retryOf?:string;
    quoteId?:string;
    browserHash?: string;
    id: string;
    businessId: string;
    offeringId: string;
    mode: BusinessMode;
    fulfillment: Fulfillment;
    idempotencyKey: string;
    payloadHash: string;
    paymentIntentId: string | null;
    settledPaymentId?: string;
    status: RequestStatus;
    payment: "CREATED" | "SUCCEEDED" | "REFUND_REQUIRED" | "REFUNDED";
    start: string | null;
    end: string | null;
    expiresAt: string;
    contact: Contact;
    photos: string[];
    confirmationHash: string;
    confirmationKeyVersion?: string;
    reference: string;
    offeringName: string;
    businessName: string;
    businessPhone: string;
    businessEmail: string;
    businessAddress: string;
    timeZone: string;
    instructions: string;
    createdAt: string;
    confirmedAt: string | null;
    priceLabel: string;
    refundReason: string | null;
}
export interface Allocation {
    id: string;
    businessId: string;
    requestId: string;
    resourceId: string;
    start: string;
    end: string;
    units: number;
    status: "HELD" | "CONFIRMED" | "RELEASED";
    expiresAt: string | null;
}
export interface Snapshot extends Omit<CheckoutSnapshot, "businessId" | "offeringId"> {
    businessId: string;
    offeringId: string;
    partySize: number;
    priceLabel: string;
    policyDisclosureVersion: string;
    customerPhone?: string;
}
export interface PaymentEvent {
    id: string;
    businessId: string;
    requestId: string;
    amountCents: number;
    currency: "USD";
    providerId: string;
    processedAt: string;
}
export interface Outbox {
    recipientAccountId?:string;
    emailGeneration?:string;
    recipientReauthorized?:boolean;
    createdAt?:string;
    id: string;
    businessId: string | null;
    destination: string;
    channel: "EMAIL" | "PUSH";
    kind: string;
    body: string;
    key: string;
    state: "PENDING" | "SENDING" | "SENT" | "FAILED";
    failureCode?: string;
    failedAt?: string;
    retryable?: boolean;
    manualRetries?: number;
    attempts: number;
    availableAt: string;
    leaseUntil: string | null;
    leaseToken?: string;
}
export interface Media {
    logoScreening?:{version:1;screenedAt:string};
    id: string;
    businessId: string;
    ownerId: string | null;
    capabilityHash: string | null;
    kind: "BUSINESS" | "QUOTE";
    bytes: string;
    quoteId?:string;
    storage?: import("../integrations/cloudinary").Asset;
    contentType: "image/webp";
    createdAt: string;
    expiresAt: string | null;
}
export interface Audit {
    policyAcceptance?:import("./policy-consent").PolicyAcceptanceEvidence;
    policyPayment?:import("./policy-consent").PolicyPaymentEvidence;
    quoteId?:string;
    id: string;
    businessId: string | null;
    requestId: string | null;
    action: string;
    at: string;
    actor: string;
}
export interface Refund {
    id: string;
    businessId: string;
    requestId: string;
    paymentId: string;
    reason: string;
    state: "REQUIRED" | "SIMULATED_REFUNDED" | "PROCESSING" | "REFUNDED" | "FAILED";
    providerId?: string;
    amountCents?: number;
    providerStatus?: string;
    createdAt: string;
    resolvedAt: string | null;
}
export interface RateBucket {
    entries?: string[];
    id: string;
    count: number;
    expiresAt: string;
}
export interface Operation {
    id: string;
    businessId: string | null;
    kind: string;
    state: "PENDING" | "RUNNING" | "DONE" | "FAILED";
    availableAt: string;
    attempts: number;
    leaseUntil: string | null;
    leaseToken?: string;
    payload: Record<string, unknown>;
}
export interface PushDevice {
    id: string;
    businessId: string;
    accountId: string;
    sessionHash: string;
    endpointHash: string;
    active: boolean;
    endpoint: string;
    keys: {
        p256dh: string;
        auth: string;
    };
    createdAt: string;
}
export interface Tables {
    appointmentSlots: Allocation;
    operations: Operation;
    push: PushDevice;
    accounts: Account;
    sessions: Session;
    tokens: Token;
    businesses: Business;
    offerings: Offering;
    resources: Resource;
    requests: RequestRecord;
    allocations: Allocation;
    snapshots: Snapshot;
    events: PaymentEvent;
    outbox: Outbox;
    media: Media;
    audits: Audit;
    refunds: Refund;
    rates: RateBucket;
}
export type Table = keyof Tables;
export interface Scope {
    accountId: string;
    businessId: string;
}
export const EMPTY_CONTENT: WebsiteContent = { headline: "", description: "", gallery: [], testimonials: [], theme: { page: 0, components: 0, trim: 0, button: "SOFT", letters: 0 } };
export const LEGACY_DISCLOSURE = "JF collects only its platform fee for request delivery or booking facilitation. Pay the business directly for the underlying offering. Once JF fulfills its obligation, cancellations, no-shows, business nonresponse or independent business nonperformance do not automatically refund the fee. Duplicate charges, JF failures and legally or provider-required refunds remain eligible for remediation. Contact the business directly for changes.";

export const ORIGINAL_BOOKING_DISCLOSURE = "JobFray collects a flat $3 appointment booking fee, exclusive of any legally required tax that may subsequently be established. All worker functionality is free. Quote requests, responses and accepting quotes are free. A fee applies only when booking an appointment. Workers collect all service payments independently. JobFray absorbs processing expenses on its own fee. Cancellation, no-show or independent worker nonperformance does not automatically refund a fulfilled booking fee. Duplicate charges, JobFray failures and legally or provider-required refunds remain eligible for remediation. Historical transactions retain their recorded fees and policy.";
export const APPOINTMENT_DISCLOSURE_VERSION="jf-appointments-v1-2026-11-28";
export const APPOINTMENT_V1_DISCLOSURE = "JobFray collects a flat $3 appointment booking fee, exclusive of any legally required tax that may subsequently be established. All worker functionality is free. Quote requests, responses and accepting quotes are free. A fee applies only when booking an appointment. Workers collect all service payments independently. JobFray absorbs processing expenses on its own fee. Customer cancellations are nonrefundable by default, subject to applicable law. Worker cancellations and verified worker no-shows qualify for a booking-fee refund. No-show claims require administrative verification. Rescheduling is worker-controlled with documented customer agreement and no additional booking fee. Duplicate charges, JobFray failures and legally or provider-required refunds remain eligible for remediation. Historical transactions retain their recorded fees and policy.";
export const CURRENT_APPOINTMENT_DISCLOSURE_VERSION="jf-appointments-v2-2026-12-21";
export const DISCLOSURE = "JobFray collects a flat $3 appointment booking fee, exclusive of any legally required tax that may subsequently be established. All worker functionality is free. Quote requests, responses and accepting quotes are free. A fee applies only when booking an appointment. Workers collect all service payments independently. JobFray absorbs processing expenses on its own fee. Customer cancellations are nonrefundable by default, subject to applicable law. Worker cancellations and verified worker no-shows qualify for a booking-fee refund. No-show claims require administrative verification. Workers and customers arrange date or time changes directly; JobFray provides no rescheduling system and charges no additional fee for those arrangements. Duplicate charges, JobFray failures and legally or provider-required refunds remain eligible for remediation. Historical transactions retain their recorded fees and policy.";
export function disclosureForPolicy(version: string,disclosureVersion?:string): string {
    if (version === "jobfray-platform-fees-v2-2026-11-23") return LEGACY_DISCLOSURE;
    if (version === "jobfray-booking-fee-v3-2026-11-27") {if(disclosureVersion==="jf-booking-v3-2026-11-27")return ORIGINAL_BOOKING_DISCLOSURE;if(disclosureVersion===undefined||disclosureVersion===APPOINTMENT_DISCLOSURE_VERSION)return APPOINTMENT_V1_DISCLOSURE;if(disclosureVersion===CURRENT_APPOINTMENT_DISCLOSURE_VERSION)return DISCLOSURE;throw new Error("Unknown booking disclosure version");}
    throw new Error("Unknown financial disclosure policy");
}
