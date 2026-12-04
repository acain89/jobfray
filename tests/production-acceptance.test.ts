import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {serviceCardPrice} from "../lib/domain/website-presentation";
import {customerServiceAddress} from "../lib/domain/customer-address";
import {ServiceAddressFields} from "../components/core/ServiceAddressFields";
import {SiteView} from "../components/core/SiteView";
import {MemoryRepository} from "../lib/core/repository";
import {modernAppointmentFixture} from "./appointment-fixtures";
import {publishedSite} from "../lib/core/business";
import {directoryRow} from "../lib/core/discovery-contract";
const prices=[{kind:"FIXED" as const,cents:2500},{kind:"ESTIMATED" as const,minimumCents:20000,maximumCents:25000},{kind:"QUOTE_REQUIRED" as const}],labels=["$25.00","Estimated price range: $200.00 \u2013 $250.00","Custom quote required."];
test("discovery, public websites, and shared previews use concise service pricing with descriptions and existing controls",async()=>{
 const f=await modernAppointmentFixture(new MemoryRepository(),prices[0]!),site=(await publishedSite(f.repo,f.business.slug))!;for(const [i,price] of prices.entries()){
  assert.equal(serviceCardPrice(price),labels[i]);const o={...f.offering,configurations:f.offering.configurations.map(c=>({...c,price}))},row=directoryRow((await f.repo.transaction([],tx=>tx.get("businesses",f.business.id)))!,[o],{text:"",mode:"",fulfillment:"",point:null},null);assert.equal(row!.offerings[0]!.priceLabel,labels[i]);
  const view={...site,offerings:site.offerings.map(o=>({...o,configurations:o.configurations.map(c=>({...c,price}))}))};for(const preview of [true,false]){const html=renderToStaticMarkup(createElement(SiteView,{site:view,preview}));assert.ok(html.includes(labels[i]!));assert.ok(html.includes(f.offering.description));assert.ok(html.includes("See Available Appointments"));assert.ok(html.includes("Request Free Quote"));assert.doesNotMatch(html,/separate.*\$3|pay the worker|not a guaranteed|Agree the final|Free quote before appointment/i);}
 }
});
test("separate private street, city, state, and ZIP fields validate and combine without new persistence columns",()=>{
 const fields={street:"200 Customer Lane, Apt. 114",city:"Austin",state:"Texas",zip:"78701"};assert.equal(customerServiceAddress(fields),"200 Customer Lane, Apt. 114, Austin, TX 78701");for(const name of ["street","city","state","zip"])assert.throws(()=>customerServiceAddress({...fields,[name]:""}),/Enter/);assert.throws(()=>customerServiceAddress({...fields,state:"ZZ"}),/valid state/);assert.throws(()=>customerServiceAddress({...fields,zip:"123"}),/ZIP/);const html=renderToStaticMarkup(createElement(ServiceAddressFields));for(const label of ["Street address and apartment","City","State","ZIP code"])assert.ok(html.includes(label));for(const name of ["address","addressCity","addressState","addressZip"])assert.ok(html.includes('name="'+name+'"'));assert.equal((html.match(/ required=""/g)??[]).length,4);
});
