import type {Transaction} from "./repository";
import type {RequestRecord} from "./model";
export type PaymentProgress="CONFIRMED"|"VERIFYING"|"UNPAID"|"RECOVERY"|"NOT_STARTED"|"PAYABLE"|"REVIEW";
/** Presentation only: never verifies payment or changes the booking/allocation. */
export async function paymentProgress(tx:Transaction,request:RequestRecord,hasRefund=false,now:Date=new Date()):Promise<PaymentProgress>{
 if(request.confirmedAt)return "CONFIRMED";
 if(hasRefund||request.status==="REFUND_REQUIRED")return "RECOVERY";
 const creation=await tx.get("operations","checkout-create:"+request.id);
 if(creation?.payload.version===2){
  if(creation.payload.phase==="UNPAID")return "UNPAID";
  if(creation.state==="FAILED"||creation.payload.phase==="REVIEW")return "REVIEW";
  if(creation.payload.phase==="PAYABLE"&&request.status==="PENDING_PAYMENT"&&Date.parse(request.expiresAt)>now.getTime())return "PAYABLE";
  return "VERIFYING";
 }
 if(!creation&&!request.paymentIntentId&&request.payment==="CREATED")return Date.parse(request.expiresAt)<=now.getTime()||request.status==="EXPIRED"?"UNPAID":"NOT_STARTED";
 if((request.status==="EXPIRED"||Date.parse(request.expiresAt)<=now.getTime())&&request.payment==="CREATED"&&request.paymentIntentId){
  const checkout=await tx.get("operations","checkout:"+request.paymentIntentId);
  if(checkout?.state==="DONE")return "UNPAID";
 }
 return "VERIFYING";
}
