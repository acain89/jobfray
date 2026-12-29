import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {WORKER_COPY,BOOKING_FEE_COPY,MARKETPLACE_MESSAGE} from "../lib/public-copy";
import {CustomerMarketing,BookingFeeExplanation} from "../components/MarketplaceCopy";
import {BookingFeeHelp} from "../components/BookingFeeHelp";
import {PaymentDisclosures} from "../components/PaymentDisclosures";
import {BookingReview} from "../components/core/BookingReview";
import {confirmDeclarations,declarations} from "../lib/domain/declarations";
import {content} from "../lib/core/validation";
import {EMPTY_CONTENT} from "../lib/core/model";
import WorkerPage from "../app/for-businesses/page";
import FeePage from "../app/booking-fee/page";
import {pageMetadata} from "../lib/site";
import {isInstallationRoute} from "../lib/pwaVisibility";
const html=(component:()=>React.ReactNode)=>renderToStaticMarkup(createElement(component));
test("owner-approved worker copy is concise and free, with one registration action",()=>{
 assert.equal(WORKER_COPY.heading,"Your skills. Your business. Your website. Free.");
 assert.deepEqual(WORKER_COPY.paragraphs,["You don't need expensive software or a big advertising budget. Create your own professional website in minutes, and share your link wherever you already advertise."]);
 assert.deepEqual(WORKER_COPY.benefits,["List your services and prices.","Set your schedule and availability.","Show customers where you work.","Receive free quote requests.","Accept appointment bookings.","Keep your phone number off your public website.","Collect service payments directly."]);
 const source=html(WorkerPage);for(const text of ["yourbusiness",".jobfray.com","Create your own professional website in minutes.","Keep your phone number off your public website.","Collect service payments directly.","No registration or renewal fees.","Advertise your link wherever you already advertise.","Get your own personalized web address.","Get Started","No subscriptions.","No commissions.","No card required."])assert.ok(source.includes(text),text);
 for(const copy of [source,JSON.stringify(WORKER_COPY)])assert.doesNotMatch(copy,/about 15 minutes|Keep your personal phone number private|Collect payments however you prefer/);
 assert.equal((source.match(/href="\/register"/g)??[]).length,1);assert.doesNotMatch(source,/Setup time is an estimate/);
});
test("active disclosures and customer review copy describe verified reviews without a testimonial feature",()=>{
 const fees=html(PaymentDisclosures),review=renderToStaticMarkup(createElement(BookingReview,{requestId:"synthetic-copy-review"}));
 assert.match(fees,/Licensing and insurance are self-reported, not independently verified/);
 assert.match(fees,/Verified-booking reviews come from eligible paid, completed appointments/);
 assert.match(fees,/Customer cancellations are nonrefundable by default/);
 assert.match(fees,/pending until provider confirmation/);
 assert.match(review,/Your verified-booking review/);assert.match(review,/For this paid, completed appointment only\. No additional fee\./);
 for(const copy of [fees,review])assert.doesNotMatch(copy,/testimonial/i);
 assert.throws(()=>content({...EMPTY_CONTENT,testimonials:[{name:"Historical",text:"Unsupported content",genuine:false}]}),/Unsupported website content/);
});
test("Render review template retains build tools in production without provisioning approval",()=>{
 const source=readFileSync("docs/render.example.yaml","utf8");
 assert.match(source,/^\s*buildCommand: npm ci --include=dev --ignore-scripts && npm run db:generate && npm run build\s*$/m);
 for(const safeguard of ["REVIEW TEMPLATE ONLY","Do not provision these","autoDeployTrigger: off","PLACEHOLDER_APPROVED_WEB_PLAN","APPLICATION role only","JOBFRAY_CHECKOUT_ENABLED"])assert.ok(source.includes(safeguard),safeguard);
});
test("launch declarations retain licensing and liability insurance without a background-check declaration",()=>{
 const confirmed=confirmDeclarations("YES","NO",new Date("2026-12-27T12:00:00Z"));assert.deepEqual(Object.keys(declarations(confirmed)).sort(),["insured","licensed"]);
 assert.throws(()=>declarations({...confirmed,backgroundCheck:{answer:"YES",confirmedAt:"2026-12-27T12:00:00.000Z"}}));
 for(const file of ["components/core/Onboarding.tsx","components/core/WorkerDetails.tsx"]){const source=readFileSync(file,"utf8");assert.ok(source.includes("Are you licensed to perform your services?"));assert.ok(source.includes("Do you carry business liability insurance?"));assert.doesNotMatch(source,/background.?check/i);}
});
test("customer guide is concise, free to browse and quote, and separates the booking fee",()=>{
 const source=html(CustomerMarketing);for(const text of ["Need a job done? Find someone on JobFray.","free to browse.","Compare services and prices.","free to request a quote.","No appointment necessary.","Ready to book?","Just a $3 booking fee.","it."])assert.ok(source.includes(text),text);
 assert.equal((source.match(/<h3>/g)??[]).length,3);
});
test("approved fee explanation is verbatim and separate from legal tax or service-payment determinations",()=>{
 assert.equal(BOOKING_FEE_COPY.heading,"A small fee. A meaningful difference.");assert.deepEqual(BOOKING_FEE_COPY.paragraphs,["Your booking fee helps cover the cost of operating, maintaining, and improving JobFray, allowing us to provide a completely free platform for independent workers looking to earn a living doing what they do best.","You get a simpler way to find and book local services. They get a professional online presence without the expense.","It's that simple."]);
 assert.ok(html(BookingFeeExplanation).includes("Your booking fee helps cover"));const source=html(FeePage);for(const text of ["costs $3","separate from the worker","total payable to JobFray is shown before Checkout","nonrefundable by default","pending until provider confirmation"])assert.ok(source.includes(text),text);
});
test("fee help is a dismissible modal in both booking paths",()=>{const source=html(BookingFeeHelp);assert.match(source,/<dialog/);assert.match(source,/<button/);assert.match(source,/>Close<\/button>/);assert.doesNotMatch(source,/target="_blank"/);for(const file of ["components/core/RequestForm.tsx","components/core/QuotePage.tsx"])assert.match(readFileSync(file,"utf8"),/<BookingFeeHelp\s*\/>/);});
test("public metadata uses accurate safe marketplace descriptions and existing approved social icon",()=>{const meta=pageMetadata("Local workers","Free searches and $3 appointments","/find");assert.equal(meta.robots&&typeof meta.robots==="object"&&meta.robots.index,false);assert.ok(JSON.stringify(meta.openGraph).includes("jf-icon-512.png"));assert.ok(JSON.stringify(meta.openGraph).includes("/find"));const layout=readFileSync("app/layout.tsx","utf8");assert.doesNotMatch(layout,/rentals|reservations|shopping carts|merchant payouts/i);assert.match(layout,/robots: \{ index: false, follow: false \}/);});
test("compact discovery shows only business navigation, certified ZIP, distance and service names",()=>{const source=readFileSync("app/find/page.tsx","utf8");assert.match(source,/role="search"/);assert.match(source,/ZIP \{b.zip\}/);assert.match(source,/b.distance/);assert.match(source,/service.name/);assert.doesNotMatch(source,/BusinessMark|View Website|o.priceLabel|<CustomerMarketing|<PaymentDisclosures/);assert.equal(MARKETPLACE_MESSAGE,"Free for workers. Free to search. Just $3 to book.");});
test("worker attribution stays canonical and new public page cannot invite installation",()=>{const source=readFileSync("components/core/SiteView.tsx","utf8");assert.match(source,/Powered by JobFray/);assert.match(source,/Get your own free business website/);assert.match(source,/platformOrigin.*\/for-businesses/);for(const path of ["/for-businesses","/booking-fee","/find"])assert.equal(isInstallationRoute(path),false);});

test("public launch disclosures retain privacy, refund and tax safeguards without obsolete preview claims",()=>{
 const terms=readFileSync("app/terms/page.tsx","utf8"),fees=readFileSync("components/PaymentDisclosures.tsx","utf8");
 assert.match(readFileSync("app/terms/versions/2026-12-27/page.tsx","utf8"),/Effective date: December 27, 2026/);
 for(const text of ["automatically participates", "including businesses that previously chose not to appear", "straight-line distance", "inclusive of the configured travel limit", "perfect location secrecy is not guaranteed"])assert.ok(terms.includes(text),text);
 for(const text of ["self-reported, not independently verified","180 days","not promises of automatic deletion","helpdesk@rentfray.com","does not establish tax exemption","pending until provider confirmation","Effective date: December 29, 2026","Andrew Cain, a sole proprietor in Texas, United States","Cloudflare Turnstile"])assert.ok(terms.includes(text),text);
 for(const source of [terms,fees,html(FeePage)])for(const obsolete of ["Private preview","Public Checkout remains disabled","Draft Terms","not legally reviewed"])assert.ok(!source.includes(obsolete),obsolete);
 assert.ok(fees.includes("nonrefundable by default"));assert.ok(fees.includes("recorded booking fee"));assert.ok(terms.includes("Historical transactions retain their recorded amounts"));
});

test("both booking paths disclose the JobFray total before checkout without charging the service price",()=>{
 const direct=readFileSync("components/core/RequestForm.tsx","utf8"),quote=readFileSync("components/core/QuotePage.tsx","utf8");
 assert.match(direct,/<strong>\$3 booking fee\.<\/strong>/);
 assert.match(quote,/<SelectedAppointment slot=\{selection\}/);
 assert.ok(direct.includes("Pay your service provider directly."));assert.ok(quote.includes("$3 booking fee."));assert.ok(!readFileSync("components/core/SelectedAppointment.tsx","utf8").includes("$3 booking fee."));
});

test("active booking and quote notices omit draft links and redundant tax clauses while historical policy readers remain intact",()=>{
 for(const file of ["components/core/RequestForm.tsx","components/core/QuoteTerms.tsx","components/PaymentDisclosures.tsx"]){const source=readFileSync(file,"utf8");assert.doesNotMatch(source,/draft Terms|legally required tax|tax exemption|\{DISCLOSURE\}/);if(file.endsWith("RequestForm.tsx")){assert.doesNotMatch(source,/Before you continue/);assert.match(source,/<PolicyConsent /);}else if(file.endsWith("QuoteTerms.tsx"))assert.doesNotMatch(source,/booking fee|before Checkout/);else assert.match(source,/before Checkout/);}
 const policy=readFileSync("lib/core/model.ts","utf8");assert.ok(policy.includes("exclusive of any legally required tax"));assert.ok(policy.includes("LEGACY_DISCLOSURE"));assert.ok(policy.includes("Customer cancellations are nonrefundable by default, subject to applicable law."));assert.ok(policy.includes("Worker cancellations and verified worker no-shows qualify for a booking-fee refund."));
});
