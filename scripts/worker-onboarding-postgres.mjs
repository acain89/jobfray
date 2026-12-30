import {verifyMigrationBytes,assertMigrationHistory,canonicalCatalog} from "./phase6b/migration-integrity.mjs";
// Creates its own empty loopback cluster. Never accepts an application database URL.
import assert from "node:assert/strict";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, realpathSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import net from "node:net";
const reviewed=JSON.parse(readFileSync("scripts/phase6b/baseline.json","utf8"));for(const m of reviewed.migrations)verifyMigrationBytes(m.name,readFileSync("prisma/migrations/"+m.name+"/migration.sql"),m.checksum);
const bin="C:/Program Files/PostgreSQL/17/bin", clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
assert.ok(existsSync(join(bin,"initdb.exe")),"PostgreSQL 17 binaries required");
const root=mkdtempSync(join(tmpdir(),"jf-worker-onboarding-disposable-")), data=join(root,"data"), nonce=randomUUID(), admin="jf_owner_"+nonce.replaceAll("-","").slice(0,12), app="jf_app_"+nonce.replaceAll("-","").slice(0,12), password=randomBytes(30).toString("hex"), database="jf_disposable";
const publicSites=process.argv.includes("--public-sites"),lifecycle=process.argv.includes("--lifecycle");
const historicalLedger=process.argv.includes("--historical-ledger");
const ledgerChecksum=(name,current)=>historicalLedger?reviewed.migrations.find(m=>m.name===name).checksum:current;
const geographicRefinements=process.argv.includes("--geographic-refinements");
const receiptMedia=process.argv.includes("--receipt-media");
const retention=process.argv.includes("--retention"),payments=process.argv.includes("--payments"),failAfterStart=process.argv.includes("--fail-after-start");
const operationalSafeguards=process.argv.includes("--operational-safeguards");
const adminDashboard=process.argv.includes("--admin-dashboard");
const emailReuse=process.argv.includes("--email-reuse");
const accountDeletionRefunds=process.argv.includes("--account-deletion-refunds");
const mandatoryDirectory=process.argv.includes("--mandatory-directory");
const round2=process.argv.includes("--round2"),dec21=process.argv.includes("--dec21"),refinements=process.argv.includes("--refinements"),premium=process.argv.includes("--premium"),customer=process.argv.includes("--customer"),consent=process.argv.includes("--consent"),verification=process.argv.includes("--verification"),privacy=process.argv.includes("--privacy"),hardening=process.argv.includes("--hardening"),dashboard=process.argv.includes("--dashboard"),discovery=process.argv.includes("--discovery"),appointments=process.argv.includes("--appointments"),quotes=process.argv.includes("--quotes"),abuse=process.argv.includes("--abuse"),website=process.argv.includes("--website"),output=resolve(operationalSafeguards?"artifacts/operational-safeguards-postgres":adminDashboard?"artifacts/admin-dashboard-postgres":emailReuse?"artifacts/email-reuse-postgres":accountDeletionRefunds?"artifacts/account-deletion-refunds-postgres":mandatoryDirectory?"artifacts/mandatory-directory-postgres":geographicRefinements?"artifacts/geographic-refinements-postgres":receiptMedia?"artifacts/receipt-media-postgres":publicSites?"artifacts/public-discovery-postgres":lifecycle?"artifacts/customer-lifecycle-postgres":historicalLedger?"artifacts/historical-ledger-postgres":retention?"artifacts/retention-postgres":payments?"artifacts/payment-recovery-postgres":failAfterStart?"artifacts/cleanup-failure-postgres":round2?"artifacts/dec21-round2-pg":dec21?"artifacts/dec21-refinements-pg":refinements?"artifacts/final-production-dec20-pg":premium?"artifacts/premium-dec20-pg":customer?"artifacts/customer-dec19-pg":consent?"artifacts/policy-consent-pg":verification?"artifacts/verification-systems":privacy?"artifacts/security-15a2":hardening?"artifacts/hardening-14":dashboard?"artifacts/dashboard-12":discovery?"artifacts/discovery-11":appointments?"artifacts/appointments-10":quotes?"artifacts/quotes-9":abuse?"artifacts/abuse-8":website?"artifacts/website-7":"artifacts/onboarding-6"), generated=join(output,"postgres-onboarding-tests.ts");mkdirSync(output,{recursive:true});
writeFileSync(join(root,"ownership.json"),JSON.stringify({nonce,root}));
const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));
let result;
const sql=(db,input)=>execFileSync(join(bin,"psql.exe"),["-X","-h","127.0.0.1","-p",String(port),"-U",admin,"-d",db,"-qAt","-v","ON_ERROR_STOP=1"],{input:"SET search_path TO public;\n"+input,encoding:"utf8",env:clean,stdio:["pipe","pipe","pipe"]});
try {
  assert.equal(existsSync(data),false);execFileSync(join(bin,"initdb.exe"),["-D",data,"-U",admin,"-A","trust","--no-locale","-E","UTF8"],{env:clean,stdio:"pipe"});
  writeFileSync(join(data,"pg_hba.conf"),`host all ${admin} 127.0.0.1/32 trust\nhost ${database},jf_catalog ${app} 127.0.0.1/32 scram-sha-256\nhost all all 0.0.0.0/0 reject\nhost all all ::0/0 reject\n`);
  execFileSync(join(bin,"pg_ctl.exe"),["-D",data,"-l",join(root,"postgres.log"),"-o",`-h 127.0.0.1 -p ${port}`,"-w","start"],{env:clean,stdio:"ignore",timeout:30000});
  const identity=sql("postgres","SELECT system_identifier FROM pg_control_system();").trim();assert.match(identity,/^\d+$/);
  if(failAfterStart)throw Error("INTENTIONAL_DISPOSABLE_FAILURE_AFTER_START");
  sql("postgres",`CREATE DATABASE ${database}; CREATE ROLE ${app} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION; REVOKE ALL ON DATABASE ${database} FROM PUBLIC; GRANT CONNECT ON DATABASE ${database} TO ${app};`);
  sql(database,`CREATE TABLE public.fixture_identity(nonce text PRIMARY KEY); INSERT INTO public.fixture_identity VALUES('${nonce}'); REVOKE ALL ON public.fixture_identity FROM PUBLIC; GRANT SELECT ON public.fixture_identity TO ${app};`);
  // Recreate historical catalog boundaries and prove prior snapshots/checksums unchanged.
  sql("postgres","CREATE DATABASE jf_catalog;");
  const names=readdirSync("prisma/migrations",{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort();
  assert.equal(names.length,15);
  const catalog=()=>canonicalCatalog(JSON.parse(sql("jf_catalog",readFileSync("scripts/phase6b/catalog.sql","utf8"))));
  const old=JSON.parse(readFileSync("scripts/phase6b/baseline.json","utf8"));old.snapshots=old.snapshots.map(canonicalCatalog);const snapshots=[catalog()], hashes=[];
  for(const name of names.slice(0,8)){const bytes=readFileSync("prisma/migrations/"+name+"/migration.sql");hashes.push({name,checksum:createHash("sha256").update(bytes).digest("hex")});if(name.includes("service_catalog_v2")){const applied=spawnSync(process.execPath,["node_modules/prisma/build/index.js","db","execute","--file","prisma/migrations/"+name+"/migration.sql"],{env:{...clean,DATABASE_URL:`postgresql://${admin}@127.0.0.1:${port}/jf_catalog`,CHECKPOINT_DISABLE:"1"},encoding:"utf8",timeout:120000});assert.equal(applied.status,0,"Historical Prisma SQL execution failed");}else sql("jf_catalog",(name.includes("flat_booking_fee_v3")?'SET search_path TO "$user",public;\n':"")+bytes.toString());snapshots.push(catalog());}
  assertMigrationHistory(hashes,old.migrations.slice(0,8));assert.deepEqual(snapshots,old.snapshots.slice(0,9));
  sql("jf_catalog",`CREATE TABLE "_prisma_migrations" (id varchar(36) PRIMARY KEY,checksum varchar(64) NOT NULL,finished_at timestamptz,migration_name varchar(255) NOT NULL,logs text,rolled_back_at timestamptz,started_at timestamptz NOT NULL DEFAULT now(),applied_steps_count integer NOT NULL DEFAULT 0);`+hashes.map(h=>`INSERT INTO "_prisma_migrations"(id,checksum,finished_at,migration_name,applied_steps_count)VALUES('${randomUUID()}','${h.checksum}',now(),'${h.name}',1);`).join(""));
  sql("jf_catalog",`CREATE SCHEMA isolation; CREATE TABLE isolation.fixture_identity(nonce text PRIMARY KEY); INSERT INTO isolation.fixture_identity VALUES('${nonce}'); GRANT USAGE ON SCHEMA isolation,public TO ${app}; GRANT SELECT ON isolation.fixture_identity TO ${app}; GRANT CONNECT ON DATABASE jf_catalog TO ${app}; GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA public TO ${app}; GRANT DELETE ON "JfSession","JfToken","JfRateBucket","JfMedia","JfDirectoryBusiness" TO ${app}; REVOKE UPDATE ON "JfCheckoutSnapshot","JfPaymentEvent","JfAudit" FROM ${app}; REVOKE ALL ON "_prisma_migrations" FROM ${app}; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ${app};`);
  const settings={url:`postgresql://${app}:${password}@127.0.0.1:${port}/jf_catalog?connection_limit=4`,nonce,app,port,hashes:join(output,"historical-hashes.json")};
  const acceptance=mode=>{assert.equal(sql("postgres","SELECT system_identifier FROM pg_control_system();").trim(),identity);const r=spawnSync(process.execPath,["--import","tsx","tests/fee-migration-support.ts",mode],{env:{...clean,NODE_ENV:"test",JF_DISPOSABLE_FIXTURE:JSON.stringify(settings)},encoding:"utf8",timeout:180000});writeFileSync(join(output,"migration-"+mode+".log"),(r.stdout??"")+(r.stderr??""));console.log(r.stdout);assert.equal(r.status,0,"Historical migration "+mode+" failed");};
  acceptance("seed");
  // Historical multi-mode rows predate the catalog retirement. Seed before migration nine.
  {const name=names[8],bytes=readFileSync("prisma/migrations/"+name+"/migration.sql");const applied=spawnSync(process.execPath,["node_modules/prisma/build/index.js","db","execute","--file","prisma/migrations/"+name+"/migration.sql"],{env:{...clean,DATABASE_URL:`postgresql://${admin}@127.0.0.1:${port}/jf_catalog`,CHECKPOINT_DISABLE:"1"},encoding:"utf8",timeout:120000});writeFileSync(join(output,"historical-catalog-migration.log"),((applied.stdout??"")+(applied.stderr??"")).replaceAll(password,"[redacted]"));assert.equal(applied.status,0,"Historical catalog migration failed: "+String(applied.stderr??applied.error??"").replaceAll(password,"[redacted]"));const checksum=createHash("sha256").update(bytes).digest("hex");hashes.push({name,checksum});snapshots.push(catalog());sql("jf_catalog",`INSERT INTO "_prisma_migrations"(id,checksum,finished_at,migration_name,applied_steps_count)VALUES('${randomUUID()}','${ledgerChecksum(name,checksum)}',now(),'${name}',1);`);assertMigrationHistory(hashes,old.migrations.slice(0,9));assert.deepEqual(snapshots,old.snapshots.slice(0,10));}

  // Preserve the entire ten-migration historical boundary before applying the quote addition.
  {const name=names[9],bytes=readFileSync("prisma/migrations/"+name+"/migration.sql");const applied=spawnSync(process.execPath,["node_modules/prisma/build/index.js","db","execute","--file","prisma/migrations/"+name+"/migration.sql"],{env:{...clean,DATABASE_URL:`postgresql://${admin}@127.0.0.1:${port}/jf_catalog`,CHECKPOINT_DISABLE:"1"},encoding:"utf8",timeout:120000});assert.equal(applied.status,0,"Historical onboarding migration failed: "+String(applied.stderr??applied.error??"").replaceAll(password,"[redacted]"));const checksum=createHash("sha256").update(bytes).digest("hex");hashes.push({name,checksum});snapshots.push(catalog());sql("jf_catalog",`INSERT INTO "_prisma_migrations"(id,checksum,finished_at,migration_name,applied_steps_count)VALUES('${randomUUID()}','${ledgerChecksum(name,checksum)}',now(),'${name}',1);`);assertMigrationHistory(hashes,old.migrations.slice(0,10));assert.deepEqual(snapshots,old.snapshots.slice(0,11));}

  {const name=names[10],bytes=readFileSync("prisma/migrations/"+name+"/migration.sql");sql("jf_catalog",bytes.toString());const checksum=createHash("sha256").update(bytes).digest("hex");hashes.push({name,checksum});snapshots.push(catalog());sql("jf_catalog",`INSERT INTO "_prisma_migrations"(id,checksum,finished_at,migration_name,applied_steps_count)VALUES('${randomUUID()}','${ledgerChecksum(name,checksum)}',now(),'${name}',1);`);assertMigrationHistory(hashes,old.migrations.slice(0,11));assert.deepEqual(snapshots,old.snapshots.slice(0,12));}
  {const name=names[11],bytes=readFileSync("prisma/migrations/"+name+"/migration.sql");sql("jf_catalog",bytes.toString());const checksum=createHash("sha256").update(bytes).digest("hex");hashes.push({name,checksum});snapshots.push(catalog());sql("jf_catalog",`INSERT INTO "_prisma_migrations"(id,checksum,finished_at,migration_name,applied_steps_count)VALUES('${randomUUID()}','${ledgerChecksum(name,checksum)}',now(),'${name}',1);`);assertMigrationHistory(hashes,old.migrations.slice(0,12));assert.deepEqual(snapshots,old.snapshots.slice(0,13));}
  {const name=names[12],bytes=readFileSync("prisma/migrations/"+name+"/migration.sql");sql("jf_catalog",bytes.toString());const checksum=createHash("sha256").update(bytes).digest("hex");hashes.push({name,checksum});snapshots.push(catalog());sql("jf_catalog",`INSERT INTO "_prisma_migrations"(id,checksum,finished_at,migration_name,applied_steps_count)VALUES('${randomUUID()}','${ledgerChecksum(name,checksum)}',now(),'${name}',1);`);assertMigrationHistory(hashes,old.migrations.slice(0,13));assert.deepEqual(snapshots,old.snapshots.slice(0,14));}
  {const name=names[13],bytes=readFileSync("prisma/migrations/"+name+"/migration.sql");sql("jf_catalog",bytes.toString());const checksum=createHash("sha256").update(bytes).digest("hex");hashes.push({name,checksum});snapshots.push(catalog());sql("jf_catalog",`INSERT INTO "_prisma_migrations"(id,checksum,finished_at,migration_name,applied_steps_count)VALUES('${randomUUID()}','${ledgerChecksum(name,checksum)}',now(),'${name}',1);`);assertMigrationHistory(hashes,old.migrations.slice(0,14));assert.deepEqual(snapshots,old.snapshots.slice(0,15));}
  const deployed=spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{env:{...clean,DATABASE_URL:`postgresql://${admin}@127.0.0.1:${port}/jf_catalog`,NEXT_TELEMETRY_DISABLED:"1"},encoding:"utf8",timeout:180000});writeFileSync(join(output,"migration-deploy.log"),(deployed.stdout??"")+(deployed.stderr??""));assert.equal(deployed.status,0,"Prisma migration deploy failed");
  assert.equal(Number(sql("jf_catalog",'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL;').trim()),15);sql("jf_catalog",`GRANT SELECT,INSERT,UPDATE ON "JfAppointmentSlot" TO ${app};GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ${app};`);acceptance("verify");snapshots.push(catalog());
  const schemaDiff=spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","diff","--from-url",`postgresql://${admin}@127.0.0.1:${port}/jf_catalog?schema=public`,"--to-schema-datamodel","prisma/schema.prisma","--script"],{env:clean,encoding:"utf8",timeout:120000});writeFileSync(join(output,"schema-drift.sql"),schemaDiff.stdout??"");assert.equal(schemaDiff.status,0,"Prisma schema comparison failed");assert.match(schemaDiff.stdout,/empty migration/,"Schema and migration must align");
  if(verification)sql("jf_catalog",readFileSync("scripts/production-account-inventory.sql","utf8"));
  const last=names[14],bytes=readFileSync("prisma/migrations/"+last+"/migration.sql");hashes.push({name:last,checksum:createHash("sha256").update(bytes).digest("hex")});
  assert.ok(old.migrations.length===14||old.migrations.length===15);assertMigrationHistory(hashes.slice(0,14),old.migrations.slice(0,14));assert.deepEqual(old.snapshots.slice(0,15),snapshots.slice(0,15));assert.equal(old.schemaChecksum,createHash("sha256").update(readFileSync("prisma/schema.prisma")).digest("hex"));
  assert.equal(old.migrations.length,15);assertMigrationHistory(hashes,old.migrations);assert.deepEqual(old.snapshots,snapshots);console.log("All fifteen reviewed migration identities and catalog boundaries preserved.");const ledgerEvidence=sql("jf_catalog",readFileSync("scripts/phase6b/read-migration-identities.sql","utf8"));assert.equal((ledgerEvidence.match(/EXACT_REVIEWED_IDENTITY/g)??[]).length,15);assert.doesNotMatch(ledgerEvidence,/DUPLICATE_MIGRATION|UNEXPECTED_MIGRATION|UNRECOGNIZED_CHECKSUM|INCOMPLETE_OR_ROLLED_BACK|MISSING_MIGRATION/);writeFileSync(join(output,"readonly-migration-identities.txt"),ledgerEvidence);
  const migrations=readdirSync("prisma/migrations",{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort().slice(0,8).map(name=>readFileSync("prisma/migrations/"+name+"/migration.sql","utf8")).join("\n");
  const helper=`
import { PrismaClient } from "@prisma/client";
import { PrismaRepository } from "../../lib/core/prisma-repository";
import { discoveryScale } from "../../tests/discovery-performance";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { after,afterEach } from "node:test";
const clients:PrismaClient[]=[];
const settings=JSON.parse(process.env.JF_DISPOSABLE_FIXTURE!);
class DisposableRepository extends PrismaRepository {
 acceptAdminBenchmark:(requestId:string,now:Date)=>Promise<void>;
 acceptHistoricalAdmin:()=>Promise<import("../../lib/core/admin-reporting").AdminAggregate>;
 acceptUnpaidReview: (id:string) => Promise<void>;
 acceptDiscoveryScale: (businessId:string) => Promise<void>;
 acceptServiceCatalog: () => Promise<void>;
 acceptFreeQuotes: (id:string) => Promise<void>;
 acceptAppointmentSafety: (id:string) => Promise<void>;
 constructor(){
  const run=(input:string)=>execFileSync(settings.psql,["-X","-h","127.0.0.1","-p",String(settings.port),"-U",settings.admin,"-d",settings.database,"-qAt","-v","ON_ERROR_STOP=1"],{input,encoding:"utf8",env:{PATH:process.env.PATH,SYSTEMROOT:process.env.SYSTEMROOT}});
  if(run("SELECT system_identifier FROM pg_control_system();").trim()!==settings.identity)throw Error("Disposable cluster identity mismatch");
  if(run("SELECT nonce FROM public.fixture_identity;").trim()!==settings.nonce)throw Error("Disposable fixture identity mismatch");
  const schema="owned_"+randomUUID().replaceAll("-","");
  run('CREATE SCHEMA "'+schema+'"; SET search_path TO "'+schema+'";'+(settings.migrations+'\\n'+settings.newMigration).replaceAll('SET search_path TO public','SET search_path TO "'+schema+'"')+'GRANT USAGE ON SCHEMA "'+schema+'" TO '+settings.app+'; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA "'+schema+'" TO '+settings.app+'; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA "'+schema+'" TO '+settings.app+'; REVOKE UPDATE,DELETE ON "JfCheckoutSnapshot","JfPaymentEvent","JfAudit" FROM '+settings.app+'; REVOKE DELETE ON "JfRequest","JfRefund","JfAppointmentSlot" FROM '+settings.app+';');
  ${operationalSafeguards||retention||lifecycle||publicSites?`run('REVOKE DELETE ON ALL TABLES IN SCHEMA "'+schema+'" FROM '+settings.app+';SET search_path TO "'+schema+'";GRANT DELETE ON "JfSession","JfToken","JfRateBucket","JfMedia","JfDirectoryBusiness" TO '+settings.app+';');`:""}
  const client=new PrismaClient({datasources:{db:{url:settings.url+"?schema="+schema+"&connection_limit=4"}}});clients.push(client);super(client);
  this.acceptHistoricalAdmin=async()=>{const url=new URL(settings.url);url.pathname="/jf_catalog";url.search="?connection_limit=1";const history=new PrismaClient({datasources:{db:{url:url.toString()}}});clients.push(history);const {aggregateAdministrator}=await import("../../lib/core/admin-aggregate-sql");const {reportingInput}=await import("../../lib/core/admin-reporting");try{return await history.$transaction(async tx=>{await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");return aggregateAdministrator(tx,reportingInput(new Date("2026-12-29T12:00:00Z")));},{timeout:20000});}finally{await history.$disconnect();}};
  this.acceptAdminBenchmark=async(requestId,now)=>{const {adminBenchmark}=await import("../../scripts/phase6b/admin-performance");await adminBenchmark(client,requestId,now);};
  this.acceptUnpaidReview=async(id:string)=>{if(!/^[a-f0-9-]{36}$/.test(id))throw Error("Invalid owned request fixture");let rejected=false;try{run('SET search_path TO "'+schema+'";BEGIN;'+\`INSERT INTO "JfOperation"(id,"businessId",kind,state,"availableAt",document) SELECT 'review:'||r.id,r."businessId",'VERIFIED_REVIEW','DONE',date_trunc('milliseconds',now()),jsonb_build_object('id','review:'||r.id,'businessId',r."businessId",'kind','VERIFIED_REVIEW','state','DONE','availableAt',date_trunc('milliseconds',now()),'attempts',0,'leaseUntil',NULL,'payload',jsonb_build_object('requestId',r.id,'rating',5,'text','','createdAt',date_trunc('milliseconds',now()),'visibility','PUBLISHED','version',0,'moderation','[]'::jsonb)) FROM "JfRequest" r WHERE r.id='\${id}';\`+'ROLLBACK;');}catch(error){if(!/Verified review requires a paid completed scoped appointment/.test(String(error.stderr)))throw error;rejected=true;}if(!rejected)throw Error("SQL accepted an unpaid review");};
  this.acceptDiscoveryScale=async businessId=>discoveryScale(client,businessId,()=>{run('ANALYZE "'+schema+'"."JfDirectoryBusiness";ANALYZE "'+schema+'"."JfOffering";ANALYZE "'+schema+'"."JfBusiness";');});
  this.acceptServiceCatalog=async()=>{};
  this.acceptAppointmentSafety=async(id:string)=>{
   if(!/^[a-f0-9-]{36}$/.test(id))throw Error("Invalid owned appointment fixture");
   const probes=[
    \`UPDATE "JfOperation" SET document=jsonb_set(document,'{payload,history}','[]'::jsonb) WHERE id='appointment:\${id}';\`,
    \`UPDATE "JfAppointmentSlot" SET document=jsonb_set(document,'{start}','"2030-01-01T00:00:00.000Z"'::jsonb) WHERE "requestId"='\${id}';\`,
    \`DELETE FROM "JfOperation" WHERE id='appointment:\${id}';\`,
    \`INSERT INTO "JfAppointmentSlot" SELECT 'tampered',"businessId","requestId","resourceId",units,start,"end",status,"expiresAt",jsonb_set(document,'{id}','"tampered"'::jsonb) FROM "JfAppointmentSlot" WHERE "requestId"='\${id}' AND status='CONFIRMED';\`
   ];
   for(const statement of probes){let rejected=false;try{run('SET search_path TO "'+schema+'";BEGIN;'+statement+'ROLLBACK;');}catch(error){if(!/Invalid appointment history scope|Immutable JobFray allocation facts|Appointment history cannot be deleted|jf_one_replacement_slot/.test(String(error.stderr)))throw error;rejected=true;}if(!rejected)throw Error("Appointment SQL tampering was accepted");}
  };

  this.acceptFreeQuotes=async(id:string)=>{
   if(!/^freequote:[a-f0-9]{64}$/.test(id))throw Error("Invalid owned fixture quote");
   const attempts=[
    \`UPDATE "JfOperation" SET document=jsonb_set(document,'{payload,response,price,cents}','999'::jsonb) WHERE id='\${id}';\`,
    \`UPDATE "JfOperation" SET document=jsonb_set(document,'{payload,contact,email}','"changed@example.test"'::jsonb) WHERE id='\${id}';\`,
    \`UPDATE "JfOperation" SET document=jsonb_set(jsonb_set(document,'{payload,state}','"CONVERTED"'::jsonb),'{payload,convertedBookingId}','"missing-booking"'::jsonb) WHERE id='\${id}'; SET CONSTRAINTS ALL IMMEDIATE;\`
   ];
   for(const statement of attempts){let rejected=false;try{run('SET search_path TO "'+schema+'"; BEGIN; '+statement+' ROLLBACK;');}catch(error){if(!/Quote identity and issued terms are immutable|Quote conversion requires a confirmed scoped booking/.test(String(error.stderr)))throw error;rejected=true;}if(!rejected)throw Error("Quote SQL tampering was accepted");}
  };
 }
}
afterEach(async()=>{await Promise.all(clients.splice(0).map(c=>c.$disconnect()));});
after(async()=>{await Promise.all(clients.map(c=>c.$disconnect()));});
`;
  const source=readFileSync(operationalSafeguards?"tests/operational-safeguards.test.ts":adminDashboard?"tests/admin-dashboard.test.ts":emailReuse?"tests/email-reuse.test.ts":accountDeletionRefunds?"tests/account-deletion-refunds.test.ts":mandatoryDirectory?"tests/mandatory-directory.test.ts":geographicRefinements?"tests/post-deployment-refinements.test.ts":receiptMedia?"tests/receipt-media-lifecycle.test.ts":publicSites?"tests/public-discovery-postgres.test.ts":lifecycle?"tests/customer-lifecycle-postgres.test.ts":retention?"tests/retention-postgres.test.ts":payments?"tests/checkout-recovery.test.ts":round2?"tests/dec21-round2.test.ts":dec21?"tests/dec21-refinements.test.ts":refinements?"tests/final-production-dec20.test.ts":premium?"tests/premium-dec20.test.ts":customer?"tests/customer-journey.test.ts":consent?"tests/policy-consent.test.ts":verification?"tests/email-verification-flow.test.ts":privacy?"tests/location-security.test.ts":hardening?"tests/financial-hardening.test.ts":dashboard?"tests/worker-dashboard.test.ts":discovery?"tests/discovery.test.ts":appointments?"tests/appointments.test.ts":quotes?"tests/free-quotes.test.ts":abuse?"tests/customer-abuse.test.ts":website?"tests/website-builder.test.ts":"tests/onboarding.test.ts","utf8").replace('"../proxy"','"../../proxy"').replaceAll('"../lib/','"../../lib/').replaceAll('"../app/','"../../app/').replaceAll('"../components/','"../../components/').replace('"./provider-fixtures"','"../../tests/provider-fixtures"').replace('"./financial-provider-fixture"','"../../tests/financial-provider-fixture"').replace('"./appointment-fixtures"','"../../tests/appointment-fixtures"').replace('"./customer-lifecycle-fixtures"','"../../tests/customer-lifecycle-fixtures"').replace('\"./public-geography-fixture\"','\"../../tests/public-geography-fixture\"').replace('"./administrator-fixture"','"../../tests/administrator-fixture"').replaceAll("new MemoryRepository()","new DisposableRepository()").replace('import { MemoryRepository } from "../../lib/core/repository";','');
  writeFileSync(generated,helper+source);
  const url=`postgresql://${app}:${password}@127.0.0.1:${port}/${database}`;
  // Native Prisma connections are constrained by the fresh cluster, role, nonce and grants;
  // a JavaScript network guard is not relied upon for native-engine isolation.
  result=spawnSync(process.execPath,["--import","tsx","--test",generated],{env:{...clean,NODE_ENV:"test",JF_DISPOSABLE_FIXTURE:JSON.stringify({psql:join(bin,"psql.exe"),port,admin,database,identity,nonce,app,migrations,newMigration:names.slice(8).map(n=>readFileSync("prisma/migrations/"+n+"/migration.sql","utf8")).join("\n"),url})},encoding:"utf8",timeout:discovery?900000:600000});
  writeFileSync(join(output,"postgres-tests.log"),(result.stdout??"")+(result.stderr??""));
  console.log(result.stdout);if(result.status!==0)throw Error("Disposable PostgreSQL service catalog regressions failed; see sanitized test log");
  if(dec21){const script=readFileSync("scripts/Read-Production-Schedule.ps1","utf8"),query=/\$inspectionSql = @"\r?\n([\s\S]*?)\r?\n"@/.exec(script)?.[1];assert.ok(query);const receipt=sql("jf_catalog",query);assert.ok(receipt.includes('"readOnly": "on"'));writeFileSync(join(output,"readonly-schedule-sql-check.txt"),receipt);}
  assert.equal(sql(database,`SELECT rolname,rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname='${app}';`).trim(),`${app}|f|f|f`);
  writeFileSync(join(output,"postgres-results.json"),JSON.stringify({postgres:17,migrations:15,tests:Number(/# tests (\d+)/.exec(result.stdout)?.[1]),restrictedRole:true,loopbackOnly:true,nonceVerified:true,clusterIdentityVerified:true,cleanup:"pending"},null,2));
} finally {
  const ownership=JSON.parse(readFileSync(join(root,"ownership.json"),"utf8"));assert.equal(ownership.nonce,nonce);assert.equal(realpathSync(root),realpathSync(ownership.root));
  if(existsSync(join(data,"postmaster.pid"))){try{execFileSync(join(bin,"pg_ctl.exe"),["-D",data,"-m","fast","-w","-t","120","stop"],{env:clean,stdio:"ignore",timeout:130000});}catch(error){if(existsSync(join(data,"postmaster.pid")))throw error;}}

  if(existsSync(generated))rmSync(generated);
  const marker=JSON.parse(readFileSync(join(root,"ownership.json"),"utf8"));assert.equal(marker.nonce,nonce);assert.equal(realpathSync(root),realpathSync(marker.root));assert.ok(root.startsWith(join(tmpdir(),"jf-worker-onboarding-disposable-")));
  const stopped=!existsSync(join(data,"postmaster.pid"));
  rmSync(root,{recursive:true});
  writeFileSync(join(output,"disposable-cleanup.json"),JSON.stringify({root,removed:!existsSync(root),nonceVerified:true,clusterStopped:stopped},null,2));
  const report=join(output,"postgres-results.json");if(existsSync(report)){const value=JSON.parse(readFileSync(report,"utf8"));value.cleanup="cluster stopped and owned temporary storage removed";writeFileSync(report,JSON.stringify(value,null,2));}console.log("Disposable cluster stopped; owned temporary storage removed.");
}
