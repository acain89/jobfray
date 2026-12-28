import test from "node:test";
import assert from "node:assert/strict";
import {StripeAdapter,STRIPE_API_VERSION} from "../lib/integrations/stripe";
import type {Transport} from "../lib/integrations/http";
const at=Date.parse("2026-11-23T12:00:00Z");
const config={key:"sk_test_synthetic",account:"acct_synthetic",live:false,origin:"https://jobfray.example.test",webhookSecrets:["whsec_synthetic"],integrationId:"synthetic"};
const input={requestId:"request",amountCents:300,currency:"USD" as const,idempotencyKey:"jf-fee:request",providerExpiresAt:at/1000+2760};
const session=(id="cs_original")=>({id,livemode:false,mode:"payment",currency:"usd",client_reference_id:"request",metadata:{jobfray_request_id:"request"},payment_method_types:["card"],amount_total:300,expires_at:input.providerExpiresAt,url:"https://checkout.stripe.com/c/pay/synthetic",status:"open",payment_status:"unpaid",payment_intent:null});
const json=(v:unknown)=>new Response(JSON.stringify(v));

test("creation persists exact Stripe parameters and API version across configuration changes and late replay",async()=>{
 const calls:RequestInit[]=[];let clock=at;
 const transport:Transport=async(url,init)=>{if(url.endsWith("/account"))return json({id:config.account});calls.push(init);return json(session());};
 const original=new StripeAdapter(config,transport,()=>clock),frozen=original.prepare(input);
 await original.create(frozen);clock+=20*60000;
 await new StripeAdapter({...config,origin:"https://changed.example.test",integrationId:"changed"},transport,()=>clock).create(frozen);
 assert.equal(calls.length,2);assert.equal(calls[0]!.body,calls[1]!.body);
 assert.equal(new URLSearchParams(String(calls[1]!.body)).get("success_url"),config.origin+"/confirmation");
 assert.equal((calls[1]!.headers as Record<string,string>)["Stripe-Version"],STRIPE_API_VERSION);
 assert.equal((calls[1]!.headers as Record<string,string>)["Idempotency-Key"],input.idempotencyKey);
});

test("a recovered creation cannot switch Stripe accounts or environments",async()=>{
 const original=new StripeAdapter(config,async()=>{throw Error("No HTTP expected");},()=>at),frozen=original.prepare(input);
 const changed=new StripeAdapter({...config,account:"acct_different"},async()=>{throw Error("No HTTP expected");},()=>at);
 await assert.rejects(changed.create(frozen),/configuration requires review/);
 await assert.rejects(changed.findCheckout(frozen,new Date(at).toISOString()),/configuration requires review/);
});

test("Stripe's 30-minute minimum is enforced at preparation, not replaced with a 15-minute expiry",()=>{
 const adapter=new StripeAdapter(config,async()=>{throw Error("No HTTP expected");},()=>at);
 assert.throws(()=>adapter.prepare({...input,providerExpiresAt:at/1000+900}),/expiry/);
 assert.equal(adapter.prepare(input).providerExpiresAt,input.providerExpiresAt);
});

test("recovery discovery pages through unrelated sessions and validates the original amount",async()=>{
 let pages=0;const adapter=new StripeAdapter(config,async url=>{if(url.endsWith("/account"))return json({id:config.account});pages++;return json(pages===1?{data:[{id:"cs_unrelated",metadata:{jobfray_request_id:"other"}}],has_more:true}:{data:[session()],has_more:false});},()=>at);
 const found=await adapter.findCheckout(input,new Date(at).toISOString());assert.equal(found?.id,"cs_original");assert.equal(pages,2);
});

test("duplicate matching sessions and incomplete provider scans never authorize replacement payment",async()=>{
 for(const duplicate of [true,false]){let pages=0;const adapter=new StripeAdapter(config,async url=>url.endsWith("/account")?json({id:config.account}):json({data:duplicate?[session(),session("cs_second")]:[{id:"cs_page_"+(++pages),metadata:{jobfray_request_id:"other"}}],has_more:!duplicate}),()=>at);await assert.rejects(adapter.findCheckout(input,new Date(at).toISOString()),/review/);}
});

test("inspection rejects session, amount and immutable expiration mismatches",async()=>{
 for(const override of [{id:"cs_other"},{amount_total:400},{expires_at:input.providerExpiresAt+60}]){const adapter=new StripeAdapter(config,async url=>json(url.endsWith("/account")?{id:config.account}:{...session(),...override}),()=>at);await assert.rejects(adapter.inspect("cs_original",input),/mismatch/);}
});

test("an explicitly expired session may report an earlier expiration without remaining unresolved",async()=>{
 const adapter=new StripeAdapter(config,async url=>json(url.endsWith("/account")?{id:config.account}:{...session(),status:"expired",expires_at:at/1000+900}),()=>at+16*60000);
 const state=await adapter.inspect("cs_original",input);assert.equal(state.status,"expired");assert.equal(state.paid,false);assert.equal(state.paymentPending,false);
});

test("expired Checkout with in-flight authentication remains financially unresolved",async()=>{
 for(const status of ["requires_action","requires_confirmation","processing","requires_capture","succeeded","requires_payment_method","canceled"]){
  const adapter=new StripeAdapter(config,async url=>json(url.endsWith("/account")?{id:config.account}:{...session(),status:"expired",payment_intent:{id:"pi_synthetic",status}}),()=>at+16*60000);
  assert.equal((await adapter.inspect("cs_original",input)).paymentPending,!["requires_payment_method","canceled"].includes(status));
 }
});

test("paid verification reports provider charge occurrence rather than the webhook observation time",async()=>{
 const paid={...session(),payment_status:"paid",status:"complete",payment_intent:{id:"pi_synthetic",status:"succeeded",amount:300,amount_received:300,currency:"usd",livemode:false,metadata:{jobfray_request_id:"request"},latest_charge:{id:"ch_synthetic",created:at/1000+899,payment_intent:"pi_synthetic",livemode:false,paid:true,currency:"usd",amount:300,payment_method_details:{type:"card",card:{brand:"visa"}}}}};
 const adapter=new StripeAdapter(config,async url=>json(url.endsWith("/account")?{id:config.account}:paid),()=>at+25*60000);
 assert.equal((await adapter.paid("cs_original")).occurredAt,new Date(at+899000).toISOString());
});
