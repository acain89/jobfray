import assert from "node:assert/strict";
import {Prisma,type PrismaClient} from "@prisma/client";
import {aggregateAdministrator} from "../../lib/core/admin-aggregate-sql";
import {reportingInput} from "../../lib/core/admin-reporting";
/** Invoked exclusively by the owned-cluster runner after its identity/nonce verification. */
export async function adminBenchmark(client:PrismaClient,requestId:string,now:Date){
 assert.ok(process.env.JF_DISPOSABLE_FIXTURE,"Disposable fixture required");
 const evidence:{accounts:number;payments:number;medianMs:number;p95Ms:number;nodeRssMiB:number;connections:number}[]=[];
 for(const size of [100,1000,10000]){
  await client.$executeRaw`INSERT INTO "JfAccount"(id,email,document) SELECT 'analytics-benchmark-'||n,'analytics-benchmark-'||n||'@example.test',a.document||jsonb_build_object('id','analytics-benchmark-'||n,'email','analytics-benchmark-'||n||'@example.test') FROM generate_series(1,${size}) n CROSS JOIN LATERAL(SELECT document FROM "JfAccount" WHERE id NOT LIKE 'analytics-benchmark-%' ORDER BY id LIMIT 1) a ON CONFLICT(id) DO NOTHING`;
  if(size<=1000){
   await client.$executeRaw`INSERT INTO "JfRequest"(id,"businessId","offeringId",mode,status,"idempotencyKey","payloadHash",document) SELECT 'analytics-booking-'||n,r."businessId",r."offeringId",r.mode,r.status,'analytics-booking-'||n,r."payloadHash",r.document||jsonb_build_object('id','analytics-booking-'||n,'idempotencyKey','analytics-booking-'||n,'reference','analytics-booking-'||n,'settledPaymentId','analytics-payment-'||n,'confirmationHash',md5('a'||n)||md5('b'||n)) FROM generate_series(1,${size}) n CROSS JOIN "JfRequest" r WHERE r.id=${requestId} ON CONFLICT(id) DO NOTHING`;
   await client.$executeRaw`INSERT INTO "JfCheckoutSnapshot"(id,"businessId","requestId","platformFeeCents","underlyingSubtotalCents","pricingPolicyVersion",document) SELECT 'analytics-snapshot-'||n,s."businessId",'analytics-booking-'||n,s."platformFeeCents",s."underlyingSubtotalCents",s."pricingPolicyVersion",s.document||jsonb_build_object('id','analytics-snapshot-'||n,'requestId','analytics-booking-'||n) FROM generate_series(1,${size}) n CROSS JOIN "JfCheckoutSnapshot" s WHERE s."requestId"=${requestId} ON CONFLICT(id) DO NOTHING`;
   await client.$executeRaw`INSERT INTO "JfPaymentEvent"(id,"businessId","requestId","providerId",document) SELECT 'analytics-event-'||n,e."businessId",'analytics-booking-'||n,'analytics-payment-'||n,e.document||jsonb_build_object('id','analytics-event-'||n,'requestId','analytics-booking-'||n,'providerId','analytics-payment-'||n) FROM generate_series(1,${size}) n CROSS JOIN LATERAL(SELECT * FROM "JfPaymentEvent" WHERE "requestId"=${requestId} ORDER BY id LIMIT 1) e ON CONFLICT(id) DO NOTHING`;
  }
  const durations:number[]=[];let payments=0;
  for(let n=0;n<5;n++){const began=performance.now(),result=await client.$transaction(async tx=>{await tx.$queryRaw`SELECT set_config('statement_timeout','10000',true)`;return aggregateAdministrator(tx,reportingInput(now));},{maxWait:10000,timeout:20000});durations.push(performance.now()-began);payments=result.financial.find(r=>r.key==="all")!.bookings;assert.equal(result.accounts.total,size+1);assert.equal(payments,Math.min(size,1000)+1);}
  durations.sort((a,b)=>a-b);const connections=await client.$queryRaw<{count:bigint}[]>(Prisma.sql`SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND usename=current_user`);evidence.push({accounts:size+1,payments,medianMs:Math.round(durations[2]!),p95Ms:Math.round(durations[4]!),nodeRssMiB:Math.round(process.memoryUsage().rss/1048576),connections:Number(connections[0]!.count)});
 }
 console.log(JSON.stringify({administratorSyntheticPostgresBenchmark:evidence,providerRequests:0,uncached:true,productionCapacityClaim:false}));
}
