import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {appointmentDate,SelectedAppointment} from "../components/core/SelectedAppointment";
import {QuoteTerms} from "../components/core/QuoteTerms";

test("selected appointment retains its business-local date and timezone label",()=>{
 assert.equal(appointmentDate("2026-12-10T00:15"),"Thursday, December 10");
 const html=renderToStaticMarkup(createElement(SelectedAppointment,{slot:{startLocal:"2026-12-10T10:15",label:"10:15 AM CST"}}));
 for(const text of ["Selected appointment","Thursday, December 10","10:15 AM CST"])assert.ok(html.includes(text));
 assert.doesNotMatch(html,/2026-12-10|No appointment has been booked/);
});

test("concise quote terms preserve the quoted price, estimate reasons, and labor designation",()=>{
 const fixed=renderToStaticMarkup(createElement(QuoteTerms,{concise:true,response:{price:{kind:"FIXED",cents:25000},included:"LABOR_MATERIALS",reasons:[]}}));
 assert.match(fixed,/\$250\.00/);assert.match(fixed,/Labor and materials included\./);assert.doesNotMatch(fixed,/Estimated|booking fee|not a guaranteed/);
 const range=renderToStaticMarkup(createElement(QuoteTerms,{concise:true,response:{price:{kind:"ESTIMATED",minimumCents:20000,maximumCents:25000},included:"LABOR_ONLY",reasons:["MATERIALS"]}}));
 for(const text of ["Estimated price range:","$200.00","$250.00","Labor only; materials are not included.","Estimate may vary with:"])assert.ok(range.includes(text));
 assert.match(range,/<li>/);assert.doesNotMatch(range,/agreed fixed price|booking fee/);
 const preview=renderToStaticMarkup(createElement(QuoteTerms,{response:{price:{kind:"FIXED",cents:25000},included:"LABOR_MATERIALS",reasons:[]}}));
 assert.match(preview,/\$250\.00/);assert.match(preview,/Labor and materials included\./);assert.doesNotMatch(preview,/booking fee|Your total is shown before Checkout|Fixed worker quote/);
});
