/** Nonce-owned synthetic file fixture only. Never imported by application runtime. */
import assert from "node:assert/strict";
import {readFile,realpath} from "node:fs/promises";
import {resolve,sep} from "node:path";
import {randomUUID} from "node:crypto";
import {FileRepository} from "../lib/core/repository";
import {observeFinancial} from "../lib/core/financial-reconciliation";
async function main(){
const workspace=await realpath(process.cwd()),root=await realpath(process.env.JF_HARDENING_BROWSER_ROOT??""),parent=resolve(workspace,"artifacts/hardening-14/browser");assert.ok(root.startsWith(parent+sep+"server-"));const marker=JSON.parse(await readFile(resolve(root,"fixture.json"),"utf8"));assert.equal(marker.purpose,"jobfray-hardening-acceptance");assert.equal(marker.nonce,process.env.JF_HARDENING_BROWSER_NONCE);assert.ok(!process.env.DATABASE_URL&&!process.env.STRIPE_SECRET_KEY&&!process.env.RENDER_SERVICE_ID);
process.chdir(root);const repo=new FileRepository(resolve(root,"artifacts/phase3-runtime")),now=new Date(),requestId=process.env.JF_HARDENING_BROWSER_REQUEST_ID??"";assert.match(requestId,/^[a-f0-9-]{36}$/);const r=await repo.transaction([],tx=>tx.get("requests",requestId));assert.ok(r?.confirmedAt&&r.settledPaymentId);
await observeFinancial(repo,async()=>({requestId:r.id,paymentId:r.settledPaymentId!,chargeId:"ch_browser_fixture",amountCents:300,currency:"USD",refunds:[{id:"re_browser_partial",amountCents:100,status:"succeeded",key:null}],disputes:[{id:"du_browser_review",amountCents:200,status:"needs_response",refundable:false,dueAt:new Date(now.getTime()+86400000).toISOString()}],processingExpenseCents:39,balanceComplete:true,balances:[{id:"txn_browser_charge",source:"ch_browser_fixture",category:"PAYMENT",amountCents:300,feeCents:39,netCents:261,availableAt:now.toISOString(),status:"available"},{id:"txn_browser_refund",source:"re_browser_partial",category:"REFUND",amountCents:-100,feeCents:0,netCents:-100,availableAt:now.toISOString(),status:"available"},{id:"txn_browser_dispute",source:"du_browser_review",category:"DISPUTE",amountCents:-200,feeCents:1500,netCents:-1700,availableAt:now.toISOString(),status:"available"}]}),r.settledPaymentId,now);
await repo.transaction([],async tx=>{await tx.put("outbox",{id:randomUUID(),businessId:r.businessId,destination:"private-fixture@example.test",channel:"EMAIL",kind:"SECURITY",body:"private-fixture-token",key:"hardening-browser-failure",state:"FAILED",attempts:8,availableAt:now.toISOString(),leaseUntil:null,failureCode:"INVALID_EMAIL_DESTINATION",failedAt:now.toISOString(),retryable:false});});console.log("Owned synthetic administrator/receipt fixture seeded; no provider calls.");

}
void main().catch(error=>{console.error(error);process.exitCode=1;});
