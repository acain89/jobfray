import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {WORKER_COPY,CUSTOMER_COPY,BOOKING_FEE_COPY,MARKETPLACE_MESSAGE} from "../lib/public-copy";
import {CustomerMarketing,BookingFeeExplanation} from "../components/MarketplaceCopy";
import {BookingFeeHelp} from "../components/BookingFeeHelp";
import WorkerPage from "../app/for-businesses/page";
import FeePage from "../app/booking-fee/page";
import {pageMetadata} from "../lib/site";
import {isInstallationRoute} from "../lib/pwaVisibility";
const html=(component:()=>React.ReactNode)=>renderToStaticMarkup(createElement(component));
test("approved worker copy is verbatim, not an earnings or paid-tier promise",()=>{
 assert.equal(WORKER_COPY.heading,"Your skills. Your business. Your website. Free.");
 assert.deepEqual(WORKER_COPY.paragraphs,["You don't need an expensive website or a big advertising budget to find local work.","JobFray gives you everything you need to establish a professional online presence, advertise your services and receive bookings."]);
 assert.deepEqual(WORKER_COPY.benefits,["Your own professional website.","Exposure to local customers.","Advertise your services, prices and service area.","Set your own schedule and availability.","Receive bookings and quote requests.","Keep your personal phone number private.","Collect payments however you prefer."]);
 assert.equal(WORKER_COPY.promise,"No subscriptions. No commissions. No card required.");assert.equal(WORKER_COPY.closing,"You do the work. You keep what you earn.");
 const source=html(WorkerPage);for(const text of ["businessname.jobfray.com","no domain registration or renewal expenses","No worker payment information","estimate; your setup time may vary","not guaranteed","Create Your Free Website"])assert.ok(source.includes(text),text);
});
test("approved customer copy is verbatim and describes a free accountless search and quote experience",()=>{
 assert.equal(CUSTOMER_COPY.heading,"Find local talent. Get the job done.");assert.deepEqual(CUSTOMER_COPY.paragraphs,["Skip the endless searching, social media posts, phone calls and unanswered messages.","JobFray connects you with independent local workers who offer the services you need."]);
 assert.deepEqual(CUSTOMER_COPY.benefits,["Find workers who service your area.","View services and pricing upfront.","Compare local service providers.","See available appointment times.","Request quotes for custom jobs.","Book directly from your phone."]);assert.equal(CUSTOMER_COPY.closing,"Less searching. Less guessing. More getting things done.");
 const source=html(CustomerMarketing);for(const text of ["No customer account or mandatory email or SMS verification","quote requests are free","pay the worker directly","does not guarantee a response","verified booking-fee payment"])assert.ok(source.includes(text));
});
test("approved fee explanation is verbatim and separate from legal tax or service-payment determinations",()=>{
 assert.equal(BOOKING_FEE_COPY.heading,"A small fee. A meaningful difference.");assert.deepEqual(BOOKING_FEE_COPY.paragraphs,["Your booking fee helps cover the cost of operating, maintaining and improving JobFray, allowing us to provide a completely free platform for independent workers looking to earn a living doing what they do best.","You get a simpler way to find and book local services. They get a professional online presence without the expense.","It's that simple."]);
 assert.ok(html(BookingFeeExplanation).includes("Your booking fee helps cover"));const source=html(FeePage);for(const text of ["costs $3","separate from the worker","total payable to JobFray is shown before Checkout","nonrefundable by default","pending until provider confirmation"])assert.ok(source.includes(text),text);
});
test("fee help preserves active forms by opening separately and appears in both booking review paths",()=>{const source=html(BookingFeeHelp);assert.match(source,/href="\/booking-fee"/);assert.match(source,/target="_blank"/);assert.match(source,/rel="noopener noreferrer"/);for(const file of ["components/core/RequestForm.tsx","components/core/QuotePage.tsx"])assert.match(readFileSync(file,"utf8"),/<BookingFeeHelp\s*\/>/);});
test("public metadata uses accurate safe marketplace descriptions and existing approved social icon",()=>{const meta=pageMetadata("Local workers","Free searches and $3 appointments","/find");assert.equal(meta.robots&&typeof meta.robots==="object"&&meta.robots.index,false);assert.ok(JSON.stringify(meta.openGraph).includes("jf-icon-512.png"));assert.ok(JSON.stringify(meta.openGraph).includes("/find"));const layout=readFileSync("app/layout.tsx","utf8");assert.doesNotMatch(layout,/rentals|reservations|shopping carts|merchant payouts/i);assert.match(layout,/robots: \{ index: false, follow: false \}/);});
test("discovery search precedes optional marketing and preserves strict qualification and privacy disclosures",()=>{const source=readFileSync("app/find/page.tsx","utf8");assert.ok(source.indexOf('role="search"')<source.indexOf("<CustomerMarketing"));assert.match(source,/Not independently verified/);assert.match(source,/verified-booking reviews/);assert.match(source,/CUSTOMER_COPY.heading/);assert.match(source,/href="\/booking-fee"/);assert.equal(MARKETPLACE_MESSAGE,"Free for workers. Free to search. Just $3 to book.");});
test("worker attribution stays canonical and new public page cannot invite installation",()=>{const source=readFileSync("components/core/SiteView.tsx","utf8");assert.match(source,/Powered by JobFray/);assert.match(source,/Get your own free business website/);assert.match(source,/platformOrigin.*\/for-businesses/);for(const path of ["/for-businesses","/booking-fee","/find"])assert.equal(isInstallationRoute(path),false);});

test("public launch disclosures retain privacy, refund and tax safeguards without obsolete preview claims",()=>{
 const terms=readFileSync("app/terms/page.tsx","utf8"),fees=readFileSync("components/PaymentDisclosures.tsx","utf8");
 for(const text of ["self-reported, not independently verified","180 days","not promises of automatic deletion","helpdesk@rentfray.com","does not establish tax exemption","pending until provider confirmation","Effective date: November 28, 2026","Andrew Cain, a sole proprietor in Texas, United States","Cloudflare Turnstile"])assert.ok(terms.includes(text),text);
 for(const source of [terms,fees,html(FeePage)])for(const obsolete of ["Private preview","Public Checkout remains disabled","Draft Terms","not legally reviewed"])assert.ok(!source.includes(obsolete),obsolete);
 assert.ok(fees.includes("nonrefundable by default"));assert.ok(fees.includes("recorded booking fee"));assert.ok(terms.includes("Historical transactions retain their recorded amounts"));
});

test("both booking paths disclose the JobFray total before checkout without charging the service price",()=>{
 const direct=readFileSync("components/core/RequestForm.tsx","utf8"),quote=readFileSync("components/core/QuotePage.tsx","utf8");
 assert.match(direct,/Total payable to JobFray now: <strong>\{money\(result.snapshot.platformFeeCents\)\}<\/strong>/);
 assert.match(quote,/Total payable to JobFray when booking: <strong>\$3.00<\/strong>/);
 assert.ok(direct.includes("service price is paid separately"));assert.ok(quote.includes("No service payment is included"));
});

test("active booking and quote notices omit draft links and redundant tax clauses while historical policy readers remain intact",()=>{
 for(const file of ["components/core/RequestForm.tsx","components/core/QuoteTerms.tsx","components/PaymentDisclosures.tsx"]){const source=readFileSync(file,"utf8");assert.doesNotMatch(source,/draft Terms|legally required tax|tax exemption|\{DISCLOSURE\}/);assert.match(source,/before Checkout/);}
 const policy=readFileSync("lib/core/model.ts","utf8");assert.ok(policy.includes("exclusive of any legally required tax"));assert.ok(policy.includes("LEGACY_DISCLOSURE"));
});
