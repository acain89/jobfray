import {createHash} from "node:crypto";
import {BOOKING_POLICIES,BOOKING_CONSENT_TEXT,BOOKING_POLICY_HREF,BOOKING_POLICY_RELEASES} from "../policies/booking-consent";
import type {Transaction} from "./repository";
import type {Audit,RequestRecord,Snapshot} from "./model";
import {AppError} from "./validation";
export interface PolicyAcceptanceEvidence {
 accepted:true;
 terms:string;privacy:string;cancellationRefund:string;consent:string;
 statement:string;policyHref:string;acceptedAt:string;paymentAttemptKey:string;
 snapshotId:string;pricingPolicyVersion:string;bookingDisclosureVersion:string|null;
}
export interface PolicyPaymentEvidence {acceptanceId:string;paymentAttemptKey:string;sessionId:string}
const digest=(value:string)=>createHash("sha256").update(value).digest("hex");
export function requirePolicyAcceptance(input:unknown){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new AppError("Agree to the Terms of Service and Cancellation & Refund Policy to continue.",400);
 const value=input as Record<string,unknown>;
 if(value.accepted!==true)throw new AppError("Agree to the Terms of Service and Cancellation & Refund Policy to continue.",400);
 if(Object.keys(value).length!==5||Object.entries(BOOKING_POLICIES).some(([key,version])=>value[key]!==version))throw new AppError("The policies have changed. Refresh this page and review them before continuing.",409);
}
export function validatePolicyEvidence(audit:Audit,request:Pick<RequestRecord,"id"|"businessId">,now:Date){
 const evidence=audit.policyAcceptance;
 const release=BOOKING_POLICY_RELEASES.find(item=>item.versions.consent===evidence?.consent);
 if(!evidence||typeof evidence.snapshotId!=="string"||!evidence.snapshotId||typeof evidence.pricingPolicyVersion!=="string"||!evidence.pricingPolicyVersion||evidence.bookingDisclosureVersion!==null&&typeof evidence.bookingDisclosureVersion!=="string")throw new AppError("Invalid policy acceptance versions",403);
 if(!request.id||!request.businessId||audit.action!=="BOOKING_POLICY_ACCEPTED"||audit.actor!=="CUSTOMER_RECEIPT"||audit.businessId!==request.businessId||audit.requestId!==request.id||!evidence||!release||evidence.accepted!==true||evidence.statement!==release.statement||evidence.policyHref!==release.href||evidence.acceptedAt!==audit.at||!Number.isFinite(Date.parse(evidence.acceptedAt))||new Date(evidence.acceptedAt).toISOString()!==evidence.acceptedAt||Date.parse(evidence.acceptedAt)>now.getTime()||evidence.paymentAttemptKey!=="jf-fee:"+request.id||Object.entries(release.versions).some(([key,version])=>evidence[key as keyof typeof BOOKING_POLICIES]!==version)||audit.id!=="booking-consent:"+digest(request.id+":"+JSON.stringify(release.versions)))throw new AppError("Valid policy acceptance is required before payment.",403);
 return audit;
}
async function assertSnapshot(tx:Transaction,request:RequestRecord,audit?:Audit){
 const snapshot=(await tx.find("snapshots",{businessId:request.businessId,requestId:request.id}))[0];
 if(!snapshot)throw new AppError("Booking policy snapshot is unavailable",503);
 if(audit&&(audit.policyAcceptance?.snapshotId!==snapshot.id||audit.policyAcceptance.pricingPolicyVersion!==snapshot.pricingPolicyVersion||audit.policyAcceptance.bookingDisclosureVersion!==(snapshot.policyDisclosureVersion??null)))throw new AppError("Policy acceptance does not match this booking",403);
 return snapshot;
}
export async function recordPolicyAcceptance(tx:Transaction,request:RequestRecord,input:unknown,now:Date){
 requirePolicyAcceptance(input);
 const id="booking-consent:"+digest(request.id+":"+JSON.stringify(BOOKING_POLICIES)),old=await tx.get("audits",id);
 if(old){await assertSnapshot(tx,request,old);return validatePolicyEvidence(old,request,now);}
 const snapshot=await assertSnapshot(tx,request);
 const evidence:PolicyAcceptanceEvidence={accepted:true,...BOOKING_POLICIES,statement:BOOKING_CONSENT_TEXT,policyHref:BOOKING_POLICY_HREF,acceptedAt:now.toISOString(),paymentAttemptKey:"jf-fee:"+request.id,...snapshotVersions(snapshot)};
 const row:Audit={id,businessId:request.businessId,requestId:request.id,action:"BOOKING_POLICY_ACCEPTED",actor:"CUSTOMER_RECEIPT",at:evidence.acceptedAt,policyAcceptance:evidence};
 await tx.put("audits",row);return row;
}
export async function recordedPolicyAcceptance(tx:Transaction,request:RequestRecord,now:Date){
 for(const release of BOOKING_POLICY_RELEASES){const id="booking-consent:"+digest(request.id+":"+JSON.stringify(release.versions)),row=await tx.get("audits",id);if(row){await assertSnapshot(tx,request,row);return validatePolicyEvidence(row,request,now);}}
 throw new AppError("Agree to the Terms of Service and Cancellation & Refund Policy before payment.",403);
}
/** Confirmation navigation follows recorded agreement evidence, never today's writer version. */
export async function receiptPolicyHref(tx:Transaction,request:RequestRecord,now:Date):Promise<string|null>{
 const prepared=await tx.get("operations","checkout-create:"+request.id);
 let acceptanceId=typeof prepared?.payload.policyAcceptanceId==="string"?prepared.payload.policyAcceptanceId:null;
 if(!acceptanceId&&request.paymentIntentId){const bindings=await tx.find("audits",{businessId:request.businessId,requestId:request.id,action:"BOOKING_POLICY_PAYMENT_BOUND"},{limit:10});acceptanceId=bindings.find(row=>row.policyPayment?.sessionId===request.paymentIntentId)?.policyPayment?.acceptanceId??null;}
 if(acceptanceId){const row=await tx.get("audits",acceptanceId);if(!row)throw new AppError("Recorded booking policy is unavailable",503);return validatePolicyEvidence(row,request,now).policyAcceptance!.policyHref;}
 for(const release of BOOKING_POLICY_RELEASES){const row=await tx.get("audits","booking-consent:"+digest(request.id+":"+JSON.stringify(release.versions)));if(row)return validatePolicyEvidence(row,request,now).policyAcceptance!.policyHref;}
 return null; // Pre-consent historical records must not be represented as accepting current terms.
}
function snapshotVersions(snapshot:Snapshot){return {snapshotId:snapshot.id,pricingPolicyVersion:snapshot.pricingPolicyVersion,bookingDisclosureVersion:snapshot.policyDisclosureVersion??null};}
export async function bindPolicyPayment(tx:Transaction,request:RequestRecord,acceptance:Audit,sessionId:string,now:Date){
 validatePolicyEvidence(acceptance,request,now);
 await assertSnapshot(tx,request,acceptance);
 const id="policy-payment:"+digest(acceptance.id+":"+sessionId);
 const old=await tx.get("audits",id);
 if(old){if(old.businessId!==request.businessId||old.requestId!==request.id||old.policyPayment?.acceptanceId!==acceptance.id||old.policyPayment.sessionId!==sessionId||old.policyPayment.paymentAttemptKey!=="jf-fee:"+request.id)throw new AppError("Invalid payment acceptance record",403);return;}
 await tx.put("audits",{id,businessId:request.businessId,requestId:request.id,action:"BOOKING_POLICY_PAYMENT_BOUND",actor:"PAYMENT",at:now.toISOString(),policyPayment:{acceptanceId:acceptance.id,paymentAttemptKey:"jf-fee:"+request.id,sessionId}});
}
