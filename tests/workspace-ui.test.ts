import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {QuoteTerms} from "../components/core/QuoteTerms";
import {storedDocument} from "../lib/core/documents";
import {quoteWorkflow,quoteSectionMatches} from "../lib/core/quote-workflow";
test("quote presentation preserves fixed and estimated prices, materials, and selected reasons without payment explanations",()=>{
 for(const concise of [true,false]){
  const fixed=renderToStaticMarkup(createElement(QuoteTerms,{response:{price:{kind:"FIXED",cents:12550},included:"LABOR_MATERIALS",reasons:[]},concise}));assert.match(fixed,/\$125\.50/);assert.match(fixed,/Labor and materials included/);assert.doesNotMatch(fixed,/\$3|booking fee|responding is free|Pay the worker|JobFray collects|Estimated/);
  const estimate=renderToStaticMarkup(createElement(QuoteTerms,{response:{price:{kind:"ESTIMATED",minimumCents:10000,maximumCents:20000},included:"LABOR_ONLY",reasons:["MATERIALS","SCOPE"]},concise}));assert.match(estimate,/\$100\.00/);assert.match(estimate,/\$200\.00/);assert.match(estimate,/materials are not included/);assert.match(estimate,/Actual material requirements/);assert.match(estimate,/Full scope of work/);assert.match(estimate,/final price may vary/);assert.doesNotMatch(estimate,/\$3|booking fee|JobFray collects|Pay the worker/);
 }
});
test("quote workflow storage is separate from lifecycle and rejects malformed scope or unsupported metadata",()=>{
 const at="2026-12-19T12:00:00.000Z",history={quoteId:"quote-a",actor:"owner-a",completedAt:at,archivedAt:null,reportedAt:null,updatedAt:at},row={id:"quote-workflow:quote-a",businessId:"business-a",kind:"QUOTE_WORKFLOW",state:"DONE",attempts:0,leaseUntil:null,availableAt:at,payload:history};
 assert.equal(storedDocument("operations",row).kind,"QUOTE_WORKFLOW");for(const changed of [{id:"quote-workflow:other"},{businessId:null},{state:"PENDING"},{attempts:1},{payload:{...history,payment:"SUCCEEDED"}},{payload:{...history,completedAt:"bad-date"}}])assert.throws(()=>storedDocument("operations",{...row,...changed}));
 assert.throws(()=>quoteWorkflow({...history,confirmedBooking:true}));assert.equal(quoteSectionMatches("ACTIVE","RESPONDED",history),false);assert.equal(quoteSectionMatches("COMPLETED","RESPONDED",history),true);assert.equal(quoteSectionMatches("CONVERTED","RESPONDED",history),false);assert.equal(quoteSectionMatches("DELETED","CONVERTED",{...history,archivedAt:at}),true);assert.equal(quoteSectionMatches("CONVERTED","CONVERTED",{...history,archivedAt:at}),true);
});
