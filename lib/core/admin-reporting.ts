import {addDays,localParts,startOfDay,localInstant} from "./time";
import {AppError} from "./validation";

export const REPORT_ZONE="America/Chicago";
export const ADMIN_PERIODS=["7","30","90","month","all"] as const;
export type AdminPeriod=typeof ADMIN_PERIODS[number];
export interface ReportRange {key:string;from:string;to:string}
export interface ReportBucket {date:string;published:number;accounts:number;bookings:number;gross:number;refunds:number;fees:number|null;adjustments:number|null;refundDatesComplete:boolean;refundAmountsComplete:boolean;exposure:number|null;exposedBookings:number}
export interface AdminAggregate {
 accounts:{total:number;verified:number;unverified:number;deleted:number;historical:number;today:number;month:number;previousToday:number;previousMonth:number};
 published:number;unknownPublication:number;firstRecordedAt:string|null;
 financial:{key:string;bookings:number;refundedBookings:number;gross:number;refunds:number;fees:number|null;adjustments:number|null;refundDatesComplete:boolean;refundAmountsComplete:boolean}[];
 buckets:ReportBucket[];
 average:{bookings:number;businessDays:number;untrackedBusinesses:number};
 status:{pendingRefunds:number;failedRefunds:number;failedOperations:number;claims:number;reportedReviews:number;closure:number;notificationFailures:number};
}
export function reportingRanges(now:Date):ReportRange[]{
 const today=localParts(now.getTime(),REPORT_ZONE).date,month=today.slice(0,7)+"-01",lastMonth=addDays(month,-1).slice(0,7)+"-01";
 const iso=(day:string)=>new Date(startOfDay(day,REPORT_ZONE)).toISOString();
 return [{key:"today",from:iso(today),to:now.toISOString()},{key:"month",from:iso(month),to:now.toISOString()},{key:"lastMonth",from:iso(lastMonth),to:iso(month)},{key:"all",from:"1970-01-01T00:00:00.000Z",to:now.toISOString()},{key:"yesterday",from:iso(addDays(today,-1)),to:iso(today)}];
}
export function reportingInput(now:Date,period:string="30",chartPeriod:string="30",customFrom="",customTo=""){
 if(!ADMIN_PERIODS.includes(period as AdminPeriod)||!["7","30","90","365","all"].includes(chartPeriod))throw new AppError("Choose a reporting period");
 const ranges=reportingRanges(now),today=localParts(now.getTime(),REPORT_ZONE).date;
 const from=(p:string)=>p==="all"?ranges[3]!.from:p==="month"?ranges[1]!.from:new Date(startOfDay(addDays(today,1-Number(p)),REPORT_ZONE)).toISOString();
 if(customFrom||customTo){if(!customFrom||!customTo||customFrom>customTo)throw new AppError("Choose valid report dates");for(const d of [customFrom,customTo])if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw new AppError("Choose valid report dates");ranges.push({key:"custom",from:new Date(startOfDay(customFrom,REPORT_ZONE)).toISOString(),to:new Date(Math.min(startOfDay(addDays(customTo,1),REPORT_ZONE),now.getTime())).toISOString()});}
 const previousDay=addDays(today,-1),dayMinute=localParts(now.getTime(),REPORT_ZONE).minute;
 const lastMonthDay=addDays(ranges[1]!.from.slice(0,10),-1),lastMonthDays=Number(lastMonthDay.slice(-2)),priorDate=lastMonthDay.slice(0,7)+"-"+String(Math.min(Number(today.slice(-2)),lastMonthDays)).padStart(2,"0");
 // Local wall-clock equivalent elapsed periods; DST days may have different real lengths.
 const wallEnd=(date:string)=>{try{return {to:new Date(localInstant(date+"T"+String(Math.floor(dayMinute/60)).padStart(2,"0")+":"+String(dayMinute%60).padStart(2,"0"),REPORT_ZONE,"EARLIER")+now.getUTCSeconds()*1000+now.getUTCMilliseconds()).toISOString(),comparable:true};}catch{return {to:new Date(startOfDay(date,REPORT_ZONE)).toISOString(),comparable:false};}};
 const priorToday=wallEnd(previousDay),priorMonth=wallEnd(priorDate);
 return {now:now.toISOString(),ranges,averageFrom:from(period),chartFrom:chartPeriod==="365"?new Date(startOfDay(new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7))-12,1)).toISOString().slice(0,10),REPORT_ZONE)).toISOString():from(chartPeriod),chartMonthly:chartPeriod==="365"||chartPeriod==="all",previousToday:{from:new Date(startOfDay(previousDay,REPORT_ZONE)).toISOString(),...priorToday},previousMonth:{from:ranges[2]!.from,...priorMonth,comparable:priorMonth.comparable&&Number(today.slice(-2))<=lastMonthDays},adminIds:(process.env.JOBFRAY_ADMIN_ACCOUNT_IDS??"").split(",").filter(Boolean)};
}
export type ReportingInput=ReturnType<typeof reportingInput>;
export function percentage(current:number,previous:number){return previous>0?Math.round((current-previous)/previous*100):null;}
export function exactCents(value:number){if(!Number.isSafeInteger(value))throw new AppError("Reporting value requires review",503);return value;}
export function netRevenue(row:{gross:number;refunds:number;fees:number|null;adjustments:number|null;refundDatesComplete:boolean;refundAmountsComplete?:boolean}){return row.fees===null||row.adjustments===null||!row.refundDatesComplete||row.refundAmountsComplete===false?null:exactCents(row.gross-row.refunds-row.fees+row.adjustments);}
export function csvCell(value:unknown){const text=String(value??"");return '"'+(/^[\s]*[=+\-@\t\r]/.test(text)&&! /^-?\d+(?:\.\d{1,2})?$/.test(text)?"'":"")+text.replaceAll('"','""')+'"';}
export function metricCsv(rows:AdminAggregate["financial"]){return ["Period,Successful bookings,Gross USD,Refunds USD,Processing fees USD,Adjustments USD,Net revenue USD,Refund period allocation complete,Refund amounts complete",...rows.map(r=>[r.key,r.bookings,(r.gross/100).toFixed(2),r.refundDatesComplete&&r.refundAmountsComplete?(r.refunds/100).toFixed(2):"Unavailable",r.fees===null?"Unavailable":(r.fees/100).toFixed(2),r.adjustments===null?"Unavailable":(r.adjustments/100).toFixed(2),netRevenue(r)===null?"Unavailable":(netRevenue(r)!/100).toFixed(2),r.refundDatesComplete,r.refundAmountsComplete].map(csvCell).join(","))].join("\r\n");}
