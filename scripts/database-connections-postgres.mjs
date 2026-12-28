import {verifyMigrationBytes} from "./phase6b/migration-integrity.mjs";
// Owns a fresh loopback-only PostgreSQL cluster. Never accepts production credentials.
import assert from "node:assert/strict";
import {randomUUID,randomBytes} from "node:crypto";
import {execFileSync,spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,readFileSync,readdirSync,realpathSync,rmSync,existsSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import net from "node:net";
const reviewed=JSON.parse(readFileSync("scripts/phase6b/baseline.json","utf8"));for(const m of reviewed.migrations)verifyMigrationBytes(m.name,readFileSync("prisma/migrations/"+m.name+"/migration.sql"),m.checksum);
const bin="C:/Program Files/PostgreSQL/17/bin",output=resolve(process.env.JF_CONNECTION_OUTPUT??"artifacts/db-connections"),nonce=randomUUID();
assert.ok(output.startsWith(resolve("artifacts")+"\\")||output.startsWith(resolve("artifacts")+"/"),"Diagnostic output must stay in workspace artifacts");
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
assert.ok(existsSync(join(bin,"initdb.exe")));mkdirSync(output,{recursive:true});
const root=mkdtempSync(join(tmpdir(),"jf-connections-owned-")),data=join(root,"data"),admin="jf_owner_"+nonce.replaceAll("-","").slice(0,12),app="jf_pool_app",database="jf_pool_disposable",password=randomBytes(30).toString("hex");
writeFileSync(join(root,"ownership.json"),JSON.stringify({nonce,root}));
const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const sql=(input)=>execFileSync(join(bin,"psql.exe"),["-X","-h","127.0.0.1","-p",String(port),"-U",admin,"-d",database,"-qAt","-v","ON_ERROR_STOP=1"],{input,encoding:"utf8",env,stdio:["pipe","pipe","pipe"]});
try{
 execFileSync(join(bin,"initdb.exe"),["-D",data,"-U",admin,"-A","trust","--no-locale","-E","UTF8"],{env,stdio:"pipe"});
 writeFileSync(join(data,"pg_hba.conf"),`host all ${admin} 127.0.0.1/32 trust\nhost ${database} ${app} 127.0.0.1/32 scram-sha-256\nhost all all 0.0.0.0/0 reject\nhost all all ::0/0 reject\n`);
 execFileSync(join(bin,"pg_ctl.exe"),["-D",data,"-l",join(root,"postgres.log"),"-o",`-h 127.0.0.1 -p ${port}`,"-w","start"],{env,stdio:"ignore",timeout:30000});
 execFileSync(join(bin,"psql.exe"),["-X","-h","127.0.0.1","-p",String(port),"-U",admin,"-d","postgres","-v","ON_ERROR_STOP=1","-c",`CREATE DATABASE ${database}`],{env,stdio:"ignore"});
 sql(`CREATE ROLE ${app} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 2; REVOKE ALL ON DATABASE ${database} FROM PUBLIC; GRANT CONNECT ON DATABASE ${database} TO ${app};`);
 const baseline=JSON.parse(readFileSync("scripts/phase6b/baseline.json","utf8"));
 const names=readdirSync("prisma/migrations",{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name).sort();
 assert.equal(names.length,baseline.migrations.length);
 for(const [i,name] of names.entries()){const bytes=readFileSync("prisma/migrations/"+name+"/migration.sql");verifyMigrationBytes(name,bytes,baseline.migrations[i].checksum);sql(bytes.toString());}
 sql(`GRANT USAGE ON SCHEMA public TO ${app};GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO ${app};GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ${app};REVOKE UPDATE,DELETE ON "JfCheckoutSnapshot","JfPaymentEvent","JfAudit" FROM ${app};CREATE TABLE fixture_identity(nonce text PRIMARY KEY);INSERT INTO fixture_identity VALUES('${nonce}');GRANT SELECT ON fixture_identity TO ${app};`);
 const identity=sql("SELECT system_identifier FROM pg_control_system();").trim();
 const result=spawnSync(process.execPath,["--import","tsx","scripts/database-connections-acceptance.ts"],{env:{...env,NODE_ENV:"test",JF_POOL_FIXTURE:JSON.stringify({url:`postgresql://${app}:${password}@127.0.0.1:${port}/${database}`,port,admin,app,database,identity,nonce,output,psql:join(bin,"psql.exe")})},encoding:"utf8",timeout:240000});
 writeFileSync(join(output,"postgres-acceptance.log"),(result.stdout??"")+(result.stderr??""));
 assert.equal(result.status,0,"Connection acceptance failed; inspect the local sanitized log");console.log(result.stdout);
}finally{
 const owner=JSON.parse(readFileSync(join(root,"ownership.json"),"utf8"));assert.equal(owner.nonce,nonce);assert.equal(realpathSync(root),realpathSync(owner.root));assert.ok(root.startsWith(join(tmpdir(),"jf-connections-owned-")));
 if(existsSync(join(data,"postmaster.pid")))execFileSync(join(bin,"pg_ctl.exe"),["-D",data,"-m","fast","-w","-t","120","stop"],{env,stdio:"ignore",timeout:130000});
 rmSync(root,{recursive:true});console.log("Stopped and removed owned disposable PostgreSQL cluster.");
}
