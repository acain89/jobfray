// Test-only preload: real disposable PostgreSQL, synthetic business, no live providers.
import {PrismaClient} from "@prisma/client";
import {PrismaRepository} from "../lib/core/prisma-repository";
import {BookingService} from "../lib/core/booking";
import {MockGeocoder,MockPaymentAdapter,MockNotificationTransport} from "../lib/core/providers";
import {verifiedDatabaseURL} from "../lib/core/database-acceptance";
import type {Runtime} from "../lib/core/runtime";
const settings=JSON.parse(process.env.JF_POOL_FIXTURE??"null"),url=new URL(settings?.url??"");
if(url.hostname!=="127.0.0.1"||url.pathname!=="/jf_pool_disposable"||url.username!=="jf_pool_app"||!settings.nonce||process.env.JOBFRAY_LOCAL_TEST!=="1")throw Error("Owned loopback fixture required");
const approved=new URL(verifiedDatabaseURL("postgresql://jobfray_app:synthetic@dpg-dc2u9qmtlv9c738ork2g-a.oregon-postgres.render.com/jobfray?connection_limit=2"));
for(const name of ["connection_limit","pool_timeout","connect_timeout"])url.searchParams.set(name,approved.searchParams.get(name)!);
const client=new PrismaClient({datasources:{db:{url:url.href}}}),repo=new PrismaRepository(client),geo=new MockGeocoder(),payments=new MockPaymentAdapter("synthetic-connection-acceptance-key-123456"),notifications=new MockNotificationTransport();
(globalThis as typeof globalThis&{jobfrayRuntime?:Promise<Runtime>}).jobfrayRuntime=(async()=>{
 const marker=await client.$queryRawUnsafe<{nonce:string}[]>("SELECT nonce FROM fixture_identity");if(marker[0]?.nonce!==settings.nonce)throw Error("Owned fixture identity mismatch");
 return {repo,booking:new BookingService(repo,geo,payments,"synthetic-connection-acceptance-key-123456"),geocoder:geo,payments,notifications,sandbox:true};
})();
