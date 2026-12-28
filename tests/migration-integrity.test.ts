import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync,realpathSync} from "node:fs";
import {resolve,join,sep} from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import baseline from "../scripts/phase6b/baseline.json";
import evidence from "../scripts/phase6b/migration-line-endings.json";
import {verifyMigrationBytes,migrationChecksums,canonicalCatalog,assertMigrationHistory} from "../scripts/phase6b/migration-integrity.mjs";
import {databaseCatalogMatches} from "../lib/core/database-acceptance";
import {migrationsFromDisk,preflight} from "../scripts/phase6b/initialize";
const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
test("clean LF checkout verifies all fifteen exact SQL identities in reviewed order",()=>{const rows=migrationsFromDisk(baseline);assert.equal(rows.length,15);assert.deepEqual(rows.map(r=>r.name),baseline.migrations.map(r=>r.name));for(const r of rows)assert.equal(hash(Buffer.from(r.sql)),r.checksum);});
for(const m of evidence.identities)test("reviewed LF/CRLF identity: "+m.name,()=>{
 const p="prisma/migrations/"+m.name+"/migration.sql",bytes=readFileSync(p),git=execFileSync("git",["show","HEAD:"+p]);assert.deepEqual(bytes,git);assert.deepEqual(bytes,execFileSync("git",["show",m.introductionCommit+":"+p],{maxBuffer:32*1024*1024}));
 assert.equal(hash(bytes),m.lfChecksum);assert.equal(verifyMigrationBytes(m.name,bytes,m.approvedChecksum),m.lfChecksum);
 const crlf=Buffer.from(bytes.toString().replaceAll("\n","\r\n"));assert.equal(hash(crlf),m.approvedChecksum);assert.equal(verifyMigrationBytes(m.name,crlf,m.approvedChecksum),m.approvedChecksum);
 assert.throws(()=>verifyMigrationBytes(m.name,Buffer.concat([bytes,Buffer.from("-- unauthorized SQL\n")]),m.approvedChecksum));
 assert.throws(()=>verifyMigrationBytes(m.name,Buffer.from(bytes.toString().replace("\n","\r\n")),m.approvedChecksum));
 assert.throws(()=>migrationChecksums(m.name,"0".repeat(64)));
});
test("unaffected migrations have no arbitrary alternate checksum",()=>{for(const m of baseline.migrations.filter(m=>!evidence.identities.some(i=>i.name===m.name)))assert.deepEqual(migrationChecksums(m.name,m.checksum),[m.checksum]);});
test("approved baseline remains byte-exact to the Git object",()=>{assert.deepEqual(readFileSync("scripts/phase6b/baseline.json"),execFileSync("git",["show","HEAD:scripts/phase6b/baseline.json"],{maxBuffer:32*1024*1024}));assert.equal(hash(readFileSync("scripts/phase6b/baseline.json")),evidence.baselineChecksum);});
test("historical ledger acceptance is narrowly pinned; altered order and unexpected checksums fail",()=>{const actual=migrationsFromDisk(baseline).map(({name,checksum})=>({name,checksum}));assertMigrationHistory(actual,baseline.migrations);assertMigrationHistory(baseline.migrations,baseline.migrations);assert.throws(()=>assertMigrationHistory([...actual].reverse(),baseline.migrations));assert.throws(()=>assertMigrationHistory(actual.map((r,i)=>i? r:{...r,checksum:"f".repeat(64)}),baseline.migrations));const sql=preflight(migrationsFromDisk(baseline),baseline);for(const m of evidence.identities){assert.ok(sql.includes(m.approvedChecksum));assert.ok(sql.includes(m.lfChecksum));}});
test("catalog aliases accept exact evidenced function rows, never SQL edits or arbitrary whitespace",()=>{for(const snapshot of baseline.snapshots){const lf=canonicalCatalog(snapshot);assert.deepEqual(canonicalCatalog(lf),lf);for(const row of lf.functions){if(!evidence.catalogFunctionIdentities.some(i=>i.function===row[0]))continue;const bad=structuredClone(lf);const item=bad.functions.find(r=>r[0]===row[0]&&r[1]===row[1])!;item[2]+=" ";assert.notDeepEqual(canonicalCatalog(bad),lf);}}});
for(const autocrlf of ["true","false"])test("deterministic checkout with core.autocrlf="+autocrlf,()=>{
 const base=resolve("artifacts/assignment2-checkouts");mkdirSync(base,{recursive:true});const root=mkdtempSync(join(base,"owned-"));assert.ok(realpathSync(root).startsWith(realpathSync(base)+sep));
 try{writeFileSync(join(root,".gitattributes"),readFileSync(".gitattributes"));mkdirSync(join(root,"prisma/migrations/example"),{recursive:true});const path="prisma/migrations/example/migration.sql",bytes=readFileSync("prisma/migrations/"+evidence.identities[0]!.name+"/migration.sql");writeFileSync(join(root,path),bytes);const git=(args:string[])=>execFileSync("git",["-c","core.autocrlf="+autocrlf,"-c","core.safecrlf=false",...args],{cwd:root,stdio:"pipe"});git(["init","--quiet"]);git(["add",".gitattributes",path]);git(["checkout-index","--all","--force"]);assert.deepEqual(readFileSync(join(root,path)),bytes);}
 finally{assert.ok(realpathSync(root).startsWith(realpathSync(base)+sep));rmSync(root,{recursive:true});}
});

test("deployed acceptance uses exact catalog aliases and still rejects altered SQL",()=>{const final=baseline.snapshots.at(-1)!;assert.ok(databaseCatalogMatches(final));assert.ok(databaseCatalogMatches(canonicalCatalog(final)));const edited=structuredClone(final);edited.functions[0]![2]+="-- changed";assert.equal(databaseCatalogMatches(edited),false);});
