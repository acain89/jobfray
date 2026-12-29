import test from "node:test";
import assert from "node:assert/strict";
const modulePath="../scripts/administrator-identity.mjs";
const modulePromise=import(modulePath);
async function inspectAdministrator(client:unknown,address:string,database:string,allowlisted:boolean){return (await modulePromise).inspectAdministrator(client,address,database,allowlisted);}
function fixture(options:{tls?:boolean;database?:string;readonly?:string;rows?:unknown[]}={}){
 const statements:string[]=[];
 const client={$transaction:async(fn:(tx:unknown)=>Promise<unknown>)=>fn({$executeRawUnsafe:async(sql:string)=>{statements.push(sql);},$queryRawUnsafe:async(sql:string)=>{statements.push(sql);return sql.startsWith("SELECT current_database")?[{database:options.database??"owned",readonly:options.readonly??"on",tls:options.tls??true}]:options.rows??[{id:"new-account-id",verified:"2026-12-29T12:00:00Z",deleted:null}];}})};
 return {client,statements};
}
test("administrator inspection is read-only and returns an identity for review without granting",async()=>{const f=fixture(),rows=await inspectAdministrator(f.client,"owner@example.test","owned",true);assert.equal(rows.at(-1).detail,"new-account-id");assert.equal(rows.at(-1).status,"REVIEW");assert.equal(f.statements[0],"SET TRANSACTION READ ONLY");assert.ok(f.statements.every(s=>!/\b(?:INSERT|UPDATE|DELETE|CREATE|GRANT)\b/i.test(s)));});
for(const options of [{tls:false},{database:"wrong"},{readonly:"off"}])test("administrator inspection rejects unsafe identity "+JSON.stringify(options),async()=>{await assert.rejects(inspectAdministrator(fixture(options).client,"owner@example.test","owned",true));});
for(const rows of [[],[{id:"retired",verified:"date",deleted:"date"}],[{id:"unverified",verified:null,deleted:null}]])test("administrator inspection refuses inactive/unverified identity "+JSON.stringify(rows),async()=>{const result=await inspectAdministrator(fixture({rows}).client,"owner@example.test","owned",true);assert.equal(result[0].status,"FAIL");assert.ok(!JSON.stringify(result).includes('"detail":"retired"'));});
test("administrator inspection requires email eligibility as well as verified account",async()=>{const result=await inspectAdministrator(fixture().client,"owner@example.test","owned",false);assert.equal(result[0].status,"FAIL");});
