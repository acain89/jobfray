import type {Transaction} from "./repository";
import type {RequestRecord} from "./model";
export type PaymentProgress="CONFIRMED"|"VERIFYING"|"UNPAID"|"RECOVERY";
/** Presentation only: never verifies payment or changes the booking/allocation. */
export async function paymentProgress(tx:Transaction,request:RequestRecord,hasRefund=false):Promise<PaymentProgress>{
 if(request.confirmedAt)return "CONFIRMED";
 if(hasRefund||request.status==="REFUND_REQUIRED")return "RECOVERY";
 if(request.status==="EXPIRED"&&request.payment==="CREATED"&&request.paymentIntentId){
  const checkout=await tx.get("operations","checkout:"+request.paymentIntentId);
  if(checkout?.state==="DONE")return "UNPAID";
 }
 return "VERIFYING";
}
