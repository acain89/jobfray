import {Prisma} from "@prisma/client";
import type {AdminAggregate,ReportingInput} from "./admin-reporting";
import {AppError} from "./validation";

export async function boundedAdministratorRead<T>(sql:Prisma.TransactionClient,read:()=>Promise<T>):Promise<T>{
 await sql.$queryRaw`SELECT set_config('jit','off',true),set_config('statement_timeout','3000',true)`;
 try{return await read();}catch(error){if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2010"&&error.meta?.code==="57014")throw new AppError("Reporting is busy. Try again.",503);throw error;}
}

/** One bounded response of database aggregates; never materializes account/payment tables in Node. */
export async function aggregateAdministrator(sql:Prisma.TransactionClient,input:ReportingInput):Promise<AdminAggregate>{
 return boundedAdministratorRead(sql,async()=>{
 const rows=await sql.$queryRaw<{data:AdminAggregate}[]>(Prisma.sql`
 WITH ranges AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(input.ranges)}::jsonb) AS r(key text,"from" timestamptz,"to" timestamptz)),
 workers AS (SELECT a.id,(a.document->>'createdAt')::timestamptz created_at,a.document->>'deletedAt' IS NOT NULL deleted,a.document->>'verifiedAt' IS NOT NULL verified,NOT EXISTS(SELECT 1 FROM "JfBusiness" b WHERE b."ownerId"=a.id) AND a.id=ANY(${input.adminIds}::text[]) AS admin_only FROM "JfAccount" a),
 eligible_business AS (SELECT b.id,b.status,b.document->'published' IS NOT NULL AND b.document->'published'<>'null'::jsonb published,a.document->>'verifiedAt' IS NOT NULL owner_verified,(a.document->>'deletedAt')::timestamptz deleted_at FROM "JfBusiness" b JOIN "JfAccount" a ON a.id=b."ownerId"),
 payments AS (
 SELECT e."providerId",e."requestId",min(e.document->>'processedAt')::timestamptz at,min((e.document->>'amountCents')::bigint) gross,
 bool_and(e.document->>'currency'='USD' AND (e.document->>'amountCents')::bigint=s."platformFeeCents") valid,
 bool_or(r.mode='SERVICE' AND r.document->>'confirmedAt' IS NOT NULL AND (r.document->>'settledPaymentId'=e."providerId" OR (r.document->>'settledPaymentId' IS NULL AND NOT EXISTS(SELECT 1 FROM "JfPaymentEvent" other WHERE other."requestId"=r.id AND other."providerId"<>e."providerId")))) booked,
 min(e."businessId") business_id
 FROM "JfPaymentEvent" e JOIN "JfRequest" r ON r.id=e."requestId" JOIN "JfCheckoutSnapshot" s ON s."requestId"=r.id
 GROUP BY e."providerId",e."requestId"
 ), p AS (SELECT * FROM payments WHERE valid AND at<${input.now}::timestamptz),
 facts AS (SELECT document->'payload'->'facts' f FROM "JfOperation" WHERE kind='FINANCIAL_STATE'),
 financial AS (SELECT p.*,
 CASE WHEN f.f->>'processingExpenseCents' IS NOT NULL AND (f.f->>'balanceComplete')::boolean THEN (f.f->>'processingExpenseCents')::bigint+coalesce((SELECT sum((b->>'feeCents')::bigint) FROM jsonb_array_elements(f.f->'balances') b WHERE b->>'category' IN ('REFUND','DISPUTE')),0) END fees,
 CASE WHEN f.f IS NULL OR (f.f->>'balanceComplete')::boolean IS NOT TRUE THEN NULL ELSE coalesce((SELECT sum((b->>'amountCents')::bigint) FROM jsonb_array_elements(f.f->'balances') b WHERE b->>'category'='DISPUTE'),0) END adjustments
 FROM p LEFT JOIN facts f ON f.f->>'paymentId'=p."providerId" AND f.f->>'requestId'=p."requestId"),
 refund_candidates AS (
 SELECT r.document->>'providerId' id,r.document->>'paymentId' payment_id,(r.document->>'resolvedAt')::timestamptz at,(r.document->>'amountCents')::bigint cents,1 priority
 FROM "JfRefund" r JOIN p ON p."providerId"=r."paymentId" WHERE r.state='REFUNDED' AND r.document->>'providerId' IS NOT NULL
 UNION ALL SELECT item->>'id',f.f->>'paymentId',NULL::timestamptz,(item->>'amountCents')::bigint,0 FROM facts f CROSS JOIN LATERAL jsonb_array_elements(f.f->'refunds') item WHERE item->>'status'='succeeded'
 ), refunds AS (SELECT id,payment_id,min(at) at,(array_agg(cents ORDER BY priority))[1] cents FROM refund_candidates GROUP BY id,payment_id),
 transitions AS (
 SELECT a."businessId",a.document->>'action' action,(a.document->>'at')::timestamptz at,
 lead(a.id) OVER (PARTITION BY a."businessId" ORDER BY a.document->>'at',CASE WHEN a.document->>'action'='WEBSITE_PUBLISHED' THEN 0 ELSE 1 END,a.id) next_transition,
 lead((a.document->>'at')::timestamptz,1,${input.now}::timestamptz) OVER (PARTITION BY a."businessId" ORDER BY a.document->>'at',CASE WHEN a.document->>'action'='WEBSITE_PUBLISHED' THEN 0 ELSE 1 END,a.id) until
 FROM "JfAudit" a WHERE a.document->>'action' IN ('WEBSITE_PUBLISHED','WEBSITE_UNPUBLISHED','BUSINESS_SUSPENDED','ACCOUNT_DELETED') AND a."businessId" IS NOT NULL
 ), ambiguous AS (SELECT "businessId" FROM transitions GROUP BY "businessId",at HAVING count(DISTINCT (action='WEBSITE_PUBLISHED'))>1), exposures AS (SELECT t."businessId",t.at,greatest(t.at,least(t.until,coalesce(b.deleted_at,${input.now}::timestamptz))) until FROM transitions t JOIN eligible_business b ON b.id=t."businessId" WHERE t.action='WEBSITE_PUBLISHED' AND (t.next_transition IS NOT NULL OR b.deleted_at IS NOT NULL OR b.status='PUBLISHED' AND b.published AND b.owner_verified) AND NOT EXISTS(SELECT 1 FROM ambiguous a WHERE a."businessId"=t."businessId")),
 account_daily AS (SELECT (created_at AT TIME ZONE 'America/Chicago')::date date,count(*) accounts FROM workers WHERE NOT admin_only AND created_at>=${input.chartFrom}::timestamptz AND created_at<${input.now}::timestamptz GROUP BY 1),
 payment_daily AS (SELECT (at AT TIME ZONE 'America/Chicago')::date date,count(DISTINCT "requestId") FILTER(WHERE booked) bookings,sum(gross) gross,CASE WHEN count(*) FILTER(WHERE fees IS NULL)>0 THEN NULL ELSE sum(fees) END fees,CASE WHEN count(*) FILTER(WHERE adjustments IS NULL)>0 THEN NULL ELSE sum(adjustments) END adjustments FROM financial WHERE at>=${input.chartFrom}::timestamptz GROUP BY 1),
 refund_daily AS (SELECT (at AT TIME ZONE 'America/Chicago')::date date,sum(cents) refunds FROM refunds WHERE at>=${input.chartFrom}::timestamptz GROUP BY 1),
 days AS (SELECT value::date date FROM generate_series((greatest(${input.chartFrom}::timestamptz,coalesce((SELECT min(created_at) FROM workers),${input.now}::timestamptz)) AT TIME ZONE 'America/Chicago')::date,(${input.now}::timestamptz AT TIME ZONE 'America/Chicago')::date,'1 day') value),
 exposure_daily AS (SELECT d.date,coalesce(sum(greatest(0,extract(epoch FROM least(e.until,(d.date+1)::timestamp AT TIME ZONE 'America/Chicago',${input.now}::timestamptz)-greatest(e.at,d.date::timestamp AT TIME ZONE 'America/Chicago')))/86400),0) exposure,count(DISTINCT e."businessId") FILTER(WHERE e.at<least((d.date+1)::timestamp AT TIME ZONE 'America/Chicago',${input.now}::timestamptz) AND e.until>=least((d.date+1)::timestamp AT TIME ZONE 'America/Chicago',${input.now}::timestamptz)) published FROM days d LEFT JOIN exposures e ON e.at<(d.date+1)::timestamp AT TIME ZONE 'America/Chicago' AND e.until>d.date::timestamp AT TIME ZONE 'America/Chicago' GROUP BY d.date),
 exposed_daily AS (SELECT (p.at AT TIME ZONE 'America/Chicago')::date date,count(DISTINCT p."requestId") bookings FROM p WHERE booked AND at>=${input.chartFrom}::timestamptz AND EXISTS(SELECT 1 FROM exposures e WHERE e."businessId"=p.business_id AND p.at>=e.at AND p.at<e.until) GROUP BY 1),
 day_values AS (SELECT d.date,coalesce(a.accounts,0) accounts,coalesce(p.bookings,0) bookings,coalesce(p.gross,0) gross,coalesce(r.refunds,0) refunds,CASE WHEN p.date IS NULL THEN 0 ELSE p.fees END fees,CASE WHEN p.date IS NULL THEN 0 ELSE p.adjustments END adjustments,(NOT EXISTS(SELECT 1 FROM refunds) AND NOT EXISTS(SELECT 1 FROM "JfRefund" WHERE state='REFUNDED')) "refundDatesComplete",NOT EXISTS(SELECT 1 FROM refunds WHERE cents IS NULL) AND NOT EXISTS(SELECT 1 FROM "JfRefund" local LEFT JOIN p ON p."providerId"=local."paymentId" WHERE local.state='REFUNDED' AND (local.document->>'providerId' IS NULL OR p."providerId" IS NULL)) "refundAmountsComplete",coalesce(e.exposure,0) exposure,coalesce(e.published,0) published,coalesce(x.bookings,0) "exposedBookings" FROM days d LEFT JOIN account_daily a USING(date) LEFT JOIN payment_daily p USING(date) LEFT JOIN refund_daily r USING(date) LEFT JOIN exposure_daily e USING(date) LEFT JOIN exposed_daily x USING(date)),
 buckets AS (SELECT CASE WHEN ${input.chartMonthly} THEN to_char(date,'YYYY-MM')||'-01' ELSE date::text END date,(array_agg(published ORDER BY date DESC))[1] published,sum(accounts) accounts,sum(bookings) bookings,sum(gross) gross,sum(refunds) refunds,CASE WHEN count(*) FILTER(WHERE fees IS NULL)>0 THEN NULL ELSE sum(fees) END fees,CASE WHEN count(*) FILTER(WHERE adjustments IS NULL)>0 THEN NULL ELSE sum(adjustments) END adjustments,bool_and("refundDatesComplete") "refundDatesComplete",bool_and("refundAmountsComplete") "refundAmountsComplete",sum(exposure) exposure,sum("exposedBookings") "exposedBookings" FROM day_values GROUP BY 1 ORDER BY 1),
 accounts AS (SELECT count(*) FILTER(WHERE NOT admin_only AND NOT deleted) total,count(*) FILTER(WHERE NOT admin_only AND NOT deleted AND verified) verified,count(*) FILTER(WHERE NOT admin_only AND NOT deleted AND NOT verified) unverified,count(*) FILTER(WHERE NOT admin_only AND deleted) deleted,count(*) FILTER(WHERE NOT admin_only) historical,
 count(*) FILTER(WHERE NOT admin_only AND created_at>=${input.ranges[0]!.from}::timestamptz AND created_at<${input.now}::timestamptz) today,
 count(*) FILTER(WHERE NOT admin_only AND created_at>=${input.ranges[1]!.from}::timestamptz AND created_at<${input.now}::timestamptz) "month",
 count(*) FILTER(WHERE NOT admin_only AND ${input.previousToday.comparable} AND created_at>=${input.previousToday.from}::timestamptz AND created_at<${input.previousToday.to}::timestamptz) "previousToday",
 count(*) FILTER(WHERE NOT admin_only AND ${input.previousMonth.comparable} AND created_at>=${input.previousMonth.from}::timestamptz AND created_at<${input.previousMonth.to}::timestamptz) "previousMonth" FROM workers),
 totals AS (SELECT r.key,(SELECT count(DISTINCT p."requestId") FROM p WHERE booked AND p.at>=r."from" AND p.at<r."to") bookings,
 (SELECT count(DISTINCT p."requestId") FROM p WHERE booked AND p.at>=r."from" AND p.at<r."to" AND EXISTS(SELECT 1 FROM refunds f WHERE f.payment_id=p."providerId")) "refundedBookings",
 (SELECT coalesce(sum(gross),0) FROM p WHERE at>=r."from" AND at<r."to") gross,
 (SELECT coalesce(sum(cents),0) FROM refunds WHERE at>=r."from" AND at<r."to" OR r.key='all' AND at IS NULL) refunds,
 (SELECT CASE WHEN count(*) FILTER(WHERE fees IS NULL)>0 THEN NULL ELSE coalesce(sum(fees),0) END FROM financial WHERE at>=r."from" AND at<r."to") fees,
 (SELECT CASE WHEN count(*) FILTER(WHERE adjustments IS NULL)>0 THEN NULL ELSE coalesce(sum(adjustments),0) END FROM financial WHERE at>=r."from" AND at<r."to") adjustments,
 (r.key='all' OR (NOT EXISTS(SELECT 1 FROM refunds) AND NOT EXISTS(SELECT 1 FROM "JfRefund" WHERE state='REFUNDED'))) "refundDatesComplete",NOT EXISTS(SELECT 1 FROM refunds WHERE cents IS NULL) AND NOT EXISTS(SELECT 1 FROM "JfRefund" local LEFT JOIN p ON p."providerId"=local."paymentId" WHERE local.state='REFUNDED' AND (local.document->>'providerId' IS NULL OR p."providerId" IS NULL)) "refundAmountsComplete" FROM ranges r)
 SELECT jsonb_build_object('accounts',(SELECT to_jsonb(a) FROM accounts a),'published',(SELECT count(*) FROM eligible_business WHERE status='PUBLISHED' AND published AND owner_verified AND deleted_at IS NULL),
 'unknownPublication',(SELECT count(*) FROM eligible_business b WHERE b.published AND NOT EXISTS(SELECT 1 FROM exposures e WHERE e."businessId"=b.id)),
 'firstRecordedAt',(SELECT min(at) FROM p),'financial',(SELECT jsonb_agg(to_jsonb(t)) FROM totals t),'buckets',coalesce((SELECT jsonb_agg(to_jsonb(b)) FROM buckets b),'[]'::jsonb),
 'average',jsonb_build_object('businessDays',(SELECT coalesce(sum(greatest(0,extract(epoch FROM least(until,${input.now}::timestamptz)-greatest(at,${input.averageFrom}::timestamptz)))/86400),0) FROM exposures WHERE at<${input.now}::timestamptz AND until>${input.averageFrom}::timestamptz),'bookings',(SELECT count(DISTINCT p."requestId") FROM p WHERE booked AND at>=${input.averageFrom}::timestamptz AND EXISTS(SELECT 1 FROM exposures e WHERE e."businessId"=p.business_id AND p.at>=e.at AND p.at<e.until)),'untrackedBusinesses',(SELECT count(*) FROM eligible_business b WHERE b.published AND NOT EXISTS(SELECT 1 FROM exposures e WHERE e."businessId"=b.id))),
 'status',jsonb_build_object('pendingRefunds',(SELECT count(*) FROM "JfRefund" WHERE state IN ('REQUIRED','PROCESSING')),'failedRefunds',(SELECT count(*) FROM "JfRefund" WHERE state='FAILED'),'failedOperations',(SELECT count(*) FROM "JfOperation" WHERE state='FAILED' AND kind IN ('CHECKOUT_CREATE','CHECKOUT_RECONCILE','PAYMENT_EVENT','FINANCIAL_RECONCILE','FINANCIAL_EVENT','FINANCIAL_HISTORY','FINANCIAL_ATTENTION','REFUND')),'claims',(SELECT count(*) FROM "JfOperation" WHERE kind='NO_SHOW_CLAIM' AND state='PENDING'),'reportedReviews',(SELECT count(*) FROM "JfOperation" report JOIN "JfOperation" review ON review.id=report.document->'payload'->>'reviewId' AND review.kind='VERIFIED_REVIEW' WHERE report.kind='REVIEW_REPORT' AND report.document->'payload'->>'createdAt'>coalesce(review.document->'payload'->'moderation'->-1->>'at','')),'closure',(SELECT count(*) FROM "JfOperation" WHERE kind='CLOSURE_APPOINTMENT_REVIEW' AND state<>'DONE'),'notificationFailures',(SELECT count(*) FROM "JfOutbox" WHERE state='FAILED'))) data`);
 return rows[0]!.data;
 });
}
