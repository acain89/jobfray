import {record,keys,InputError} from "../domain/validation";
import type {Transaction} from "./repository";
export interface QuoteWorkflow {quoteId:string;completedAt:string|null;archivedAt:string|null;reportedAt:string|null;actor:string;updatedAt:string}
export const QUOTE_SECTIONS=["","ACTIVE","SUBMITTED","RESPONDED","CLOSED","CONVERTED","COMPLETED","DELETED","REPORTED"] as const;
export function quoteWorkflow(input:unknown):QuoteWorkflow{
 const v=record(input);keys(v,["quoteId","completedAt","archivedAt","reportedAt","actor","updatedAt"]);
 if(typeof v.quoteId!=="string"||!v.quoteId||v.quoteId.length>100||typeof v.actor!=="string"||!v.actor||v.actor.length>100)throw new InputError("Invalid quote history");
 const date=(value:unknown):string=>{if(typeof value!=="string"||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)throw new InputError("Invalid quote history date");return value;};
 return {quoteId:v.quoteId,actor:v.actor,completedAt:v.completedAt===null?null:date(v.completedAt),archivedAt:v.archivedAt===null?null:date(v.archivedAt),reportedAt:v.reportedAt===null?null:date(v.reportedAt),updatedAt:date(v.updatedAt)};
}
export function quoteSectionMatches(section:string,state:string,history:QuoteWorkflow|null){
 const managed=Boolean(history?.completedAt||history?.archivedAt||history?.reportedAt);
 if(section==="COMPLETED")return Boolean(history?.completedAt&&!history.archivedAt);
 if(section==="DELETED")return Boolean(history?.archivedAt);
 if(section==="REPORTED")return Boolean(history?.reportedAt);
 if(section==="ACTIVE")return !managed&&(state==="SUBMITTED"||state==="RESPONDED");
 if(section==="SUBMITTED"||section==="RESPONDED")return !managed&&state===section;
 return !section||section==="CLOSED"&&["DECLINED","EXPIRED"].includes(state)||section===state;
}
export async function quoteHistories(tx:Transaction,businessId:string,ids:readonly string[]){
 const rows=ids.length?await tx.find("operations",{businessId,kind:"QUOTE_WORKFLOW"},{limit:Math.max(ids.length,1),oneOf:{field:"id",values:ids.map(id=>"quote-workflow:"+id)}}):[];
 return new Map(rows.map(row=>{const value=quoteWorkflow(row.payload);return [value.quoteId,value];}));
}
/** Worker organization only: never changes the quote, booking, payment, guard, or customer link. */
export async function markQuoteWorkflow(tx:Transaction,businessId:string,quoteId:string,action:"COMPLETE"|"ARCHIVE"|"REPORT",actor:string,now:Date){
 const id="quote-workflow:"+quoteId,old=await tx.get("operations",id);
 if(old&&(old.kind!=="QUOTE_WORKFLOW"||old.businessId!==businessId))throw new InputError("Invalid quote history scope");
 const history:QuoteWorkflow=old?quoteWorkflow(old.payload):{quoteId,completedAt:null,archivedAt:null,reportedAt:null,actor,updatedAt:now.toISOString()};
 const field=action==="COMPLETE"?"completedAt":action==="ARCHIVE"?"archivedAt":"reportedAt";
 if(history[field])return false;
 history[field]=now.toISOString();history.actor=actor;history.updatedAt=now.toISOString();
 await tx.put("operations",{id,businessId,kind:"QUOTE_WORKFLOW",state:"DONE",attempts:0,leaseUntil:null,availableAt:history.updatedAt,payload:{...history}});return true;
}
