import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
const evidence=JSON.parse(readFileSync(resolve("scripts/phase6b/migration-line-endings.json"),"utf8"));
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const baselineBytes=readFileSync(resolve("scripts/phase6b/baseline.json"));
if(digest(baselineBytes)!==evidence.baselineChecksum)throw Error("Approved baseline bytes changed; explicit review is required");
const functions=new Map();
for(const snapshot of JSON.parse(baselineBytes).snapshots)for(const row of snapshot.functions){
 const identity=evidence.catalogFunctionIdentities.find(v=>v.approvedRowChecksum===digest(JSON.stringify(row)));
 if(!identity)continue;
 const lf=[row[0],row[1],row[2].replaceAll("\r\n","\n")];
 if(digest(JSON.stringify(lf))!==identity.lfRowChecksum)throw Error("Catalog line-ending identity changed");
 functions.set(identity.approvedRowChecksum,{approved:row,lf});functions.set(identity.lfRowChecksum,{approved:row,lf});
}
/** Exact full-row aliases, not general SQL/whitespace normalization. All other catalog fields stay exact. */
export function canonicalCatalog(value){return {...value,functions:value.functions.map(row=>functions.get(digest(JSON.stringify(row)))?.lf??row)};}
export function canonicalCatalogSQL(expression){
 const quote=v=>"'"+JSON.stringify(v).replaceAll("'","''")+"'::jsonb";
 const variants=[...new Set([...functions.values()])];
 return `jsonb_set(${expression},'{functions}',coalesce((SELECT jsonb_agg(CASE ${variants.map(v=>`WHEN f=${quote(v.approved)} THEN ${quote(v.lf)}`).join(' ')} ELSE f END ORDER BY n) FROM jsonb_array_elements(${expression}->'functions') WITH ORDINALITY x(f,n)),'[]'::jsonb))`;
}
/** Only the six documented, byte-exact identities have an alternate representation. */
export function migrationChecksums(name,approved){
 const identity=evidence.identities.find(v=>v.name===name);
 if(!identity)return [approved];
 if(identity.approvedChecksum!==approved)throw Error("Reviewed migration identity changed");
 return [approved,identity.lfChecksum];
}
export function verifyMigrationBytes(name,bytes,approved){
 const checksum=digest(bytes),allowed=migrationChecksums(name,approved);
 if(!allowed.includes(checksum))throw Error("Migration differs from reviewed catalog fixture: "+name);
 const identity=evidence.identities.find(v=>v.name===name);
 if(identity){
  const lf=Buffer.from(bytes.toString("utf8").replaceAll("\r\n","\n"));
  if(digest(lf)!==identity.lfChecksum||digest(Buffer.from(lf.toString("utf8").replaceAll("\n","\r\n")))!==identity.approvedChecksum)throw Error("Migration line-ending provenance mismatch");
 }
 return checksum;
}
export function assertMigrationHistory(actual,expected){
 if(actual.length!==expected.length)throw Error("Migration history length changed");
 for(let i=0;i<actual.length;i++)if(actual[i].name!==expected[i].name||!migrationChecksums(expected[i].name,expected[i].checksum).includes(actual[i].checksum))throw Error("Migration history differs from reviewed identities");
}
