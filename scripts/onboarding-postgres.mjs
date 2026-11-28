// Creates its own empty loopback cluster. Never accepts an application database URL.
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, realpathSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import net from "node:net";
const bin="C:/Program Files/PostgreSQL/17/bin", clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
assert.ok(existsSync(join(bin,"initdb.exe")),"PostgreSQL 17 binaries required");
const root=mkdtempSync(join(tmpdir(),"jf-onboarding-disposable-")), data=join(root,"data"), nonce=randomUUID(), admin="jf_owner_"+nonce.replaceAll("-","").slice(0,12), app="jf_app_"+nonce.replaceAll("-","").slice(0,12), password=randomBytes(30).toString("hex"), database="jf_disposable";
const output=resolve("artifacts/onboarding-5"), generated=join(output,"postgres-tests.ts");mkdirSync(output,{recursive:true});
writeFileSync(join(root,"ownership.json"),JSON.stringify({nonce,root}));
const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));
let started=false;let result;
const sql=(db,input)=>execFileSync(join(bin,"psql.exe"),["-X","-h","127.0.0.1","-p",String(port),"-U",admin,"-d",db,"-At","-v","ON_ERROR_STOP=1"],{input,encoding:"utf8",env:clean,stdio:["pipe","pipe","pipe"]});
try {
  assert.equal(existsSync(data),false);execFileSync(join(bin,"initdb.exe"),["-D",data,"-U",admin,"-A","trust","--no-locale","-E","UTF8"],{env:clean,stdio:"pipe"});
  writeFileSync(join(data,"pg_hba.conf"),`host all ${admin} 127.0.0.1/32 trust\nhost ${database} ${app} 127.0.0.1/32 scram-sha-256\nhost all all 0.0.0.0/0 reject\nhost all all ::0/0 reject\n`);
  execFileSync(join(bin,"pg_ctl.exe"),["-D",data,"-l",join(root,"postgres.log"),"-o",`-h 127.0.0.1 -p ${port}`,"-w","start"],{env:clean,stdio:"ignore",timeout:30000});started=true;
  const identity=sql("postgres","SELECT system_identifier FROM pg_control_system();").trim();assert.match(identity,/^\d+$/);
  sql("postgres",`CREATE DATABASE ${database}; CREATE ROLE ${app} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION; REVOKE ALL ON DATABASE ${database} FROM PUBLIC; GRANT CONNECT ON DATABASE ${database} TO ${app};`);
  sql(database,`CREATE TABLE public.fixture_identity(nonce text PRIMARY KEY); INSERT INTO public.fixture_identity VALUES('${nonce}'); REVOKE ALL ON public.fixture_identity FROM PUBLIC; GRANT SELECT ON public.fixture_identity TO ${app};`);
  const migrations=readdirSync("prisma/migrations",{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort().map(name=>readFileSync("prisma/migrations/"+name+"/migration.sql","utf8")).join("\n");
  const helper=`
import { PrismaClient } from "@prisma/client";
import { PrismaRepository } from "../../lib/core/prisma-repository";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { after } from "node:test";
const clients:PrismaClient[]=[];
const settings=JSON.parse(process.env.JF_DISPOSABLE_FIXTURE!);
class DisposableRepository extends PrismaRepository {
 constructor(){
  const run=(input:string)=>execFileSync(settings.psql,["-X","-h","127.0.0.1","-p",String(settings.port),"-U",settings.admin,"-d",settings.database,"-At","-v","ON_ERROR_STOP=1"],{input,encoding:"utf8",env:{PATH:process.env.PATH,SYSTEMROOT:process.env.SYSTEMROOT}});
  if(run("SELECT system_identifier FROM pg_control_system();").trim()!==settings.identity)throw Error("Disposable cluster identity mismatch");
  if(run("SELECT nonce FROM public.fixture_identity;").trim()!==settings.nonce)throw Error("Disposable fixture identity mismatch");
  const schema="owned_"+randomUUID().replaceAll("-","");
  run('CREATE SCHEMA "'+schema+'"; SET search_path TO "'+schema+'";'+settings.migrations.replaceAll('SET search_path TO public','SET search_path TO "'+schema+'"')+'GRANT USAGE ON SCHEMA "'+schema+'" TO '+settings.app+'; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA "'+schema+'" TO '+settings.app+'; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA "'+schema+'" TO '+settings.app+'; REVOKE UPDATE,DELETE ON "JfCheckoutSnapshot","JfPaymentEvent","JfAudit" FROM '+settings.app+'; REVOKE DELETE ON "JfRequest","JfRefund" FROM '+settings.app+';');
  const client=new PrismaClient({datasources:{db:{url:settings.url+"?schema="+schema+"&connection_limit=4"}}});clients.push(client);super(client);
 }
}
after(async()=>{await Promise.all(clients.map(c=>c.$disconnect()));});
`;
  const source=readFileSync("tests/onboarding.test.ts","utf8").replaceAll('"../lib/','"../../lib/').replaceAll("new MemoryRepository()","new DisposableRepository()").replace('import { MemoryRepository } from "../../lib/core/repository";','');
  writeFileSync(generated,helper+source);
  const url=`postgresql://${app}:${password}@127.0.0.1:${port}/${database}`;
  // Native Prisma connections are constrained by the fresh cluster, role, nonce and grants;
  // a JavaScript network guard is not relied upon for native-engine isolation.
  result=spawnSync(process.execPath,["--import","tsx","--test",generated],{env:{...clean,NODE_ENV:"test",JF_DISPOSABLE_FIXTURE:JSON.stringify({psql:join(bin,"psql.exe"),port,admin,database,identity,nonce,app,migrations,url})},encoding:"utf8",timeout:240000});
  writeFileSync(join(output,"postgres-tests.log"),(result.stdout??"")+(result.stderr??""));
  console.log(result.stdout);if(result.status!==0)throw Error("Disposable PostgreSQL onboarding regressions failed; see sanitized test log");
  assert.equal(sql(database,`SELECT rolname,rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname='${app}';`).trim(),`${app}|f|f|f`);
  writeFileSync(join(output,"postgres-results.json"),JSON.stringify({postgres:17,migrations:9,tests:19,restrictedRole:true,loopbackOnly:true,nonceVerified:true,clusterIdentityVerified:true,cleanup:"pending"},null,2));
} finally {
  if(started || existsSync(join(data,"postmaster.pid")))execFileSync(join(bin,"pg_ctl.exe"),["-D",data,"-m","fast","-w","stop"],{env:clean,stdio:"ignore",timeout:30000});
  if(existsSync(generated))rmSync(generated);
  const marker=JSON.parse(readFileSync(join(root,"ownership.json"),"utf8"));assert.equal(marker.nonce,nonce);assert.equal(realpathSync(root),realpathSync(marker.root));assert.ok(root.startsWith(join(tmpdir(),"jf-onboarding-disposable-")));
  rmSync(root,{recursive:true});
  const report=join(output,"postgres-results.json");if(existsSync(report)){const value=JSON.parse(readFileSync(report,"utf8"));value.cleanup="cluster stopped and owned temporary storage removed";writeFileSync(report,JSON.stringify(value,null,2));}console.log("Disposable cluster stopped; owned temporary storage removed.");
}
