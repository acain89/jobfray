import {bookingAcceptance} from "../lib/policies/booking-consent";
import {confirmPublicGeography} from "../lib/core/geography-management";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OfferingForm } from "../components/core/ManagementForms";
import test from "node:test";
import assert from "node:assert/strict";
import { fixture, input, now } from "./provider-fixtures";
import { saveOffering, publishedSite, directory, businessOfferings } from "../lib/core/business";
import { servicePrice, servicePriceLabel, type ServicePrice } from "../lib/domain/service-catalog";
import { storedDocument } from "../lib/core/documents";
import { emptyOnboarding, setupConfiguration } from "../lib/domain/onboarding";

function payload(f: Awaited<ReturnType<typeof fixture>>, price: ServicePrice = { kind: "FIXED", cents: 2500 }) {
    const c = f.offering.configurations.find(c => c.mode === "SERVICE")!;
    return { name: "Independent service", description: "Professional local work", photos: [], active: true, resourceId: f.resource.id, configurations: [{ ...c, price }] };
}
async function create(f: Awaited<ReturnType<typeof fixture>>, price?: ServicePrice) { return saveOffering(f.repo, f.owner.token, f.business.id, null, payload(f, price), now); }

test("service price contracts reject malformed, inverted and incompatible monetary fields", () => {
    for (const p of [{kind:"FIXED",cents:-1},{kind:"FIXED",cents:1.5},{kind:"FIXED",cents:"300"},{kind:"FIXED",cents:NaN},{kind:"FIXED",cents:Infinity},{kind:"FIXED",cents:Number.MAX_SAFE_INTEGER+1},{kind:"FIXED",cents:300,maximumCents:500},{kind:"ESTIMATED",minimumCents:100,maximumCents:100},{kind:"ESTIMATED",minimumCents:200,maximumCents:100},{kind:"ESTIMATED",minimumCents:0,maximumCents:1.5},{kind:"ESTIMATED",minimumCents:0},{kind:"ESTIMATED",minimumCents:0,maximumCents:1,cents:0},{kind:"QUOTE_REQUIRED",cents:0},{kind:"VARIABLE"},{kind:"STARTING",cents:100}]) assert.throws(()=>servicePrice(p));
    assert.deepEqual(servicePrice({kind:"FIXED",cents:0}),{kind:"FIXED",cents:0});
    assert.deepEqual(servicePrice({kind:"ESTIMATED",minimumCents:0,maximumCents:Number.MAX_SAFE_INTEGER}),{kind:"ESTIMATED",minimumCents:0,maximumCents:Number.MAX_SAFE_INTEGER});
    assert.match(servicePriceLabel({kind:"ESTIMATED",minimumCents:1000,maximumCents:2500}),/not a guaranteed fixed price/);
});

for (const price of [{kind:"FIXED",cents:0},{kind:"ESTIMATED",minimumCents:1500,maximumCents:6500},{kind:"QUOTE_REQUIRED"}] satisfies ServicePrice[]) test(`new ${price.kind} service persists one typed configuration and a capacity relationship`,async()=>{
    const f=await fixture(), o=await create(f,price);
    assert.equal(o.catalogVersion,2);assert.equal(o.configurations.length,1);assert.equal(o.configurations[0]!.mode,"SERVICE");assert.equal(o.resourceId,f.resource.id);
    assert.deepEqual(storedDocument("offerings",await f.repo.transaction([],tx=>tx.get("offerings",o.id))),o);
    assert.deepEqual(o.configurations[0]!.fulfillments,["MOBILE","STOREFRONT"]);
});

test("all server mutation paths reject new retired, multi-mode and obsolete pricing configurations",async()=>{
    const f=await fixture(), base=payload(f);
    for(const mode of ["RENTAL","RESERVATION","QUOTE"]){const old=f.offering.configurations.find(c=>c.mode===mode)!;await assert.rejects(saveOffering(f.repo,f.owner.token,f.business.id,null,{...base,configurations:[old]},now),/Retired/);}
    await assert.rejects(saveOffering(f.repo,f.owner.token,f.business.id,null,{...base,configurations:f.offering.configurations},now),/Retired/);
    for(const p of [{kind:"STARTING",cents:100},{kind:"VARIABLE"},{kind:"FIXED",cents:100,minimumCents:0}])await assert.rejects(saveOffering(f.repo,f.owner.token,f.business.id,null,{...base,configurations:[{...base.configurations[0],price:p}]},now));
    await assert.rejects(saveOffering(f.repo,f.owner.token,f.business.id,f.offering.id,base,now),/Historical retired/);
    const newService=await create(f);await assert.rejects(saveOffering(f.repo,f.owner.token,f.business.id,newService.id,{...base,configurations:[f.offering.configurations.find(c=>c.mode==="RENTAL")]},now),/Retired/);
});

test("estimated review and immutable snapshot retain both bounds with only a 300-cent Checkout",async()=>{
    const f=await fixture(), price={kind:"ESTIMATED",minimumCents:1200,maximumCents:8900} as const,o=await create(f,price),s={...input(f),offeringId:o.id};
    const review=await f.service.preview(s,now);assert.deepEqual(review.servicePrice,price);assert.equal(review.underlyingSubtotalCents,null);assert.equal(review.platformFeeCents,300);assert.match(review.priceLabel,/not a guaranteed fixed price/);
    await assert.rejects(f.service.checkout(s,f.capability,"tampered-estimate",now,"synthetic-browser-capability-binding",{...review,servicePrice:{...price,maximumCents:9000}}),/changed/);
    assert.equal(await f.repo.transaction([],tx=>tx.count("requests",{})),0);
    const r=await f.service.checkout(s,f.capability,"estimate",now,"synthetic-browser-capability-binding",{...review,servicePrice:{maximumCents:8900,minimumCents:1200,kind:"ESTIMATED"}}), before=structuredClone(r.snapshot);
    assert.deepEqual(r.snapshot.servicePrice,price);assert.equal(r.snapshot.unitAmountCents,null);assert.equal(r.snapshot.priceKind,"UNKNOWN");
    const intent=await f.service.intent(r.requestId,r.confirmationToken,now,bookingAcceptance());assert.equal(intent.amountCents,300);
    await saveOffering(f.repo,f.owner.token,f.business.id,o.id,payload(f,{kind:"ESTIMATED",minimumCents:2000,maximumCents:9999}),now);
    const replay=await f.service.checkout(s,f.capability,"estimate",now,"synthetic-browser-capability-binding");assert.deepEqual(replay.snapshot,before);
    const event=f.payments.event(intent);await Promise.all([f.service.paymentEvent(event.payload,event.signature,now),f.service.paymentEvent(event.payload,event.signature,now)]);
    assert.deepEqual((await f.service.confirmation(r.confirmationToken)).snapshot,before);assert.equal(await f.repo.transaction([],tx=>tx.count("events",{})),1);
    assert.throws(()=>storedDocument("snapshots",{...before,priceBasis:"FIXED"}));
    assert.throws(()=>storedDocument("snapshots",{...before,servicePrice:{...price,maximumCents:0}}));assert.throws(()=>storedDocument("snapshots",{...before,unitAmountCents:1200,underlyingSubtotalCents:1200,priceKind:"KNOWN"}));
});

test("custom quote service cannot create paid requests, holds or provider intents",async()=>{
    const f=await fixture(),o=await create(f,{kind:"QUOTE_REQUIRED"}),s={...input(f),offeringId:o.id};
    let geocodes=0;f.geo.address=async()=>{geocodes++;throw Error("No geocoding for a quote");};
    await assert.rejects(f.service.preview(s,now),/free.*unavailable/i);await assert.rejects(f.service.checkout(s,f.capability,"free-quote",now,"synthetic-browser-capability-binding"),/free.*unavailable/i);
    await assert.rejects(f.service.checkout({...s,fulfillment:"MOBILE",contact:{...s.contact,address:"Not needed"}},f.capability,"free-mobile-quote",now,"synthetic-browser-capability-binding"),/free.*unavailable/i);assert.equal(geocodes,0);
    for(const t of ["requests","allocations","snapshots"] as const)assert.equal(await f.repo.transaction([],tx=>tx.count(t,{})),0);
});

test("geographic eligibility remains exact for mobile services and storefront never requires a customer address",async()=>{
    const f=await fixture(),o=await create(f),s={...input(f),offeringId:o.id,fulfillment:"MOBILE" as const,contact:{...input(f).contact,address:"200 Customer Lane, Austin, TX 78701"}};
    const b=(await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;await confirmPublicGeography(f.repo,f.owner.token,b.id,{zip:"78701",coverage:{[f.offering.id]:8,[o.id]:8},revision:b.revision,confirmed:true},f.geo,now);
    const r=await f.service.checkout(s,f.capability,"eligible-mobile",now,"synthetic-browser-capability-binding");assert.equal(r.snapshot.platformFeeCents,300);
    const geo=f.geo.address.bind(f.geo);f.geo.address=async()=>({latitude:40,longitude:-100});
    await assert.rejects(f.service.checkout(s,f.capability,"outside-mobile",now,"synthetic-browser-capability-binding"),/not available at that address/);f.geo.address=geo;
    const store={...s,fulfillment:"STOREFRONT" as const};await assert.rejects(f.service.checkout(store,f.capability,"unneeded-private-address",now,"synthetic-browser-capability-binding"),/not needed/);
});

test("historical offerings remain readable, retired configurations cannot change, and discovery exposes services only",async()=>{
    const f=await fixture(),old=structuredClone(f.offering);assert.deepEqual(storedDocument("offerings",old),old);
    for(const price of [{kind:"STARTING",cents:1000},{kind:"VARIABLE"}] as const){
        const c=f.offering.configurations.find(c=>c.mode==="SERVICE")!;
        const markup=renderToStaticMarkup(createElement(OfferingForm,{business:f.business,resources:[f.resource],offering:{...f.offering,configurations:[{...c,price}]},onSaved:()=>{}}));
        assert.match(markup,/<option value="" selected="">Choose a service pricing type/);assert.match(markup,/No price is converted automatically/);
    }
    const site=await publishedSite(f.repo,f.business.slug);assert.ok(site);assert.ok(site.offerings.every(o=>o.configurations.every(c=>c.mode==="SERVICE")));
    const rows=await directory(f.repo,{text:"",mode:"",fulfillment:"",zip:"78701"},f.geo);assert.equal(rows.length,1);assert.ok(rows[0]!.offerings.every(o=>o.modes.every(m=>m==="SERVICE")));
    assert.deepEqual(await directory(f.repo,{text:"",mode:"RENTAL",fulfillment:"",zip:"78701"},f.geo),[]);
    const changed=old.configurations.map(c=>c.mode==="RENTAL"?{...c,radiusMiles:99}:c);
    await assert.rejects(saveOffering(f.repo,f.owner.token,f.business.id,old.id,{...payload(f),configurations:changed},now),/Retired/);
    assert.deepEqual(await f.repo.transaction([],tx=>tx.get("offerings",old.id)),old);
});

test("service catalog has no arbitrary service-count limit and preserves tenant ownership checks",async()=>{
    const f=await fixture();for(let i=0;i<126;i++)await create(f,{kind:"FIXED",cents:i});
    assert.equal(await f.repo.transaction([],tx=>tx.count("offerings",{businessId:f.business.id})),127);
    assert.equal((await f.repo.transaction([],tx=>businessOfferings(tx,f.business.id))).length,127);
    await assert.rejects(saveOffering(f.repo,undefined,f.business.id,null,payload(f),now));
    const bad={...payload(f),resourceId:"another-business-resource"};await assert.rejects(saveOffering(f.repo,f.owner.token,f.business.id,null,bad,now),/not found/);
});

test("onboarding maps only supported service pricing and retains both estimated amounts",()=>{
    const d=emptyOnboarding().draft;d.serving=["TRAVEL","VISIT"];d.item.priceKind="ESTIMATED";d.item.amount="12.34";d.item.maximumAmount="56.78";
    const c=setupConfiguration(d);assert.deepEqual(c.price,{kind:"ESTIMATED",minimumCents:1234,maximumCents:5678});assert.deepEqual(c.fulfillments,["MOBILE","STOREFRONT"]);
    d.item.maximumAmount="12.34";assert.throws(()=>setupConfiguration(d));d.item.mode="RENTAL";assert.throws(()=>setupConfiguration(d),/services/);
});
