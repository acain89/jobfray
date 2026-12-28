import type {Transaction} from "./repository";
import type {FreeQuote} from "../domain/quotes";
import {enqueue} from "./security";
/** Caller holds the tenant lock and validates an outstanding customer-facing transition. */
export async function notifyQuoteClosure(tx:Transaction,q:FreeQuote,reason:"DECLINED"|"ACCOUNT_CLOSED",now:Date){
 const prefix="free-quote-response:"+q.id+":";
 const obsolete=await tx.find("outbox",{businessId:q.businessId,kind:"FREE_QUOTE_RESPONSE",state:"PENDING"},{limit:100,ranges:[{field:"key",operator:"gte",value:prefix},{field:"key",operator:"lt",value:prefix+"\uffff"}]});
 for(const row of obsolete)await tx.put("outbox",{...row,state:"FAILED",retryable:false,failureCode:"QUOTE_CLOSED"});
 await enqueue(tx,{businessId:q.businessId,destination:q.contact.email,channel:"EMAIL",kind:reason==="DECLINED"?"FREE_QUOTE_DECLINED":"FREE_QUOTE_ACCOUNT_CLOSED",body:reason==="DECLINED"?q.businessName+" was unable to provide a quote for "+q.serviceName+".\n\nYou can find another local worker on JobFray.":q.businessName+" is no longer available on JobFray.\nYour quote request for "+q.serviceName+" has been closed.",key:"free-quote-terminal:"+q.id},now);
}
