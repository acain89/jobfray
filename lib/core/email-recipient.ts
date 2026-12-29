import {createHash} from "node:crypto";
import type {Transaction} from "./repository";
import type {Outbox} from "./model";
import {emailRetirementKey} from "./account-email";
const workerKinds=new Set(["CONFIRMED_REQUEST","FREE_QUOTE_SUBMITTED","APPOINTMENT_CHANGED"]);
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
export async function emailBinding(tx:Transaction,row:Pick<Outbox,"kind"|"body"|"key"|"businessId"|"destination">){
 if(workerKinds.has(row.kind)&&row.businessId)return (await tx.get("businesses",row.businessId))?.ownerId;
 if(row.kind==="VERIFY_EMAIL"||row.kind==="RESET_PASSWORD")return (await tx.find("tokens",{hash:digest(row.body),purpose:row.kind},{limit:1}))[0]?.subject;
 if(row.kind==="SECURITY"&&row.key.startsWith("security-password:"))return (await tx.get("tokens",row.key.slice("security-password:".length)))?.subject;
 return undefined;
}
/** Final delivery fence. Registration is never proof of ownership of older customer/worker records. */
export async function emailDeliveryAllowed(tx:Transaction,row:Outbox,now:Date){
 if(row.channel!=="EMAIL")return true;
 if(row.destination.endsWith("@accounts.invalid"))return false;
 const accountId=row.recipientAccountId??await emailBinding(tx,row);
 if((workerKinds.has(row.kind)||row.kind==="SECURITY")&&!accountId)return false;
 if(accountId){const account=await tx.get("accounts",accountId);if(!account||account.deletedAt||account.email!==row.destination)return false;}
 if(row.kind==="VERIFY_EMAIL"||row.kind==="RESET_PASSWORD"){
  const token=(await tx.find("tokens",{hash:digest(row.body),purpose:row.kind},{limit:1}))[0];
  if(!token||token.subject!==accountId||token.usedAt||Date.parse(token.expiresAt)<=now.getTime())return false;
 }
 const retirement=await tx.get("operations",emailRetirementKey(row.destination));
 if(!retirement)return true;
 if(row.emailGeneration!==retirement.payload.generation)return false;
 if(accountId)return true;
 const after=(value:string)=>Date.parse(value)>Date.parse(String(retirement.payload.retiredAt));
 if(row.kind==="QUOTE_BOOKING_CONFIRMED"||row.kind==="RECEIPT_ACCESS"){
  const token=(await tx.find("tokens",{hash:digest(row.body),purpose:"REQUEST_CAPABILITY"},{limit:1}))[0];
  let request=token?await tx.get("requests",token.subject):null;
  if(!request)request=(await tx.find("requests",{confirmationHash:digest(row.body)},{limit:1}))[0]??null;
  return Boolean(request?.contact.email===row.destination&&(after(request.createdAt)||row.kind==="RECEIPT_ACCESS"&&row.recipientReauthorized===true));
 }
 if(row.kind==="APPOINTMENT_CHANGED_CUSTOMER"){
  const request=await tx.get("requests",row.key.split(":")[1]??"");return Boolean(request?.contact.email===row.destination&&after(request.createdAt));
 }
 if(["FREE_QUOTE_RESPONSE","FREE_QUOTE_DECLINED","FREE_QUOTE_ACCOUNT_CLOSED"].includes(row.kind)){
  const id=row.kind==="FREE_QUOTE_RESPONSE"?(await tx.find("tokens",{hash:digest(row.body),purpose:"REQUEST_CAPABILITY"},{limit:1}))[0]?.subject:row.key.slice("free-quote-terminal:".length);
  const quote=id?await tx.get("operations",id):null;return Boolean(quote&&typeof quote.payload.createdAt==="string"&&after(quote.payload.createdAt));
 }
 return false;
}
