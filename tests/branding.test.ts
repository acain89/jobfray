import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "../components/PlatformLanding";
import BusinessPage from "../app/for-businesses/page";
import { PaymentDisclosures } from "../components/PaymentDisclosures";
import { businessEntries, registrationHref, validEntryContext, onboardingContextKey } from "../lib/marketing";
import { isInstallationRoute } from "../lib/pwaVisibility";
import StartPage from "../app/start-a-business/page";
import OnlinePage from "../app/get-your-business-online/page";
import GrowPage from "../app/grow-your-business/page";
import LegacyMobilePage from "../app/online-mobile-businesses/page";
import LegacyStorefrontPage from "../app/storefront-businesses/page";
import HowPage from "../app/how-it-works/page";

test("landing has exactly two balanced audience cards and only their two destinations", () => {
  const html = renderToStaticMarkup(createElement(HomePage));
  assert.equal((html.match(/class="audience-card"/g) ?? []).length, 2);
  assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]), ["/find", "/for-businesses"]);
  for (const text of ["Local talent.", "Local customers.", "One place.", "Get Your Free Website", "Find Local Workers", "Free websites for independent workers."]) assert.ok(html.includes(text));
  assert.doesNotMatch(html, /jobfray-builder|website-pricing|journey-steps|brand-cta|customer-benefits/);
});
test("worker acquisition puts concise pricing first and exposes one registration entry", () => {
  const html = renderToStaticMarkup(createElement(BusinessPage));
  for (const text of ["Your skills.","Your business.","Your website.","Free.","No subscriptions.","No commissions.","No card required.","Get your service online.","yourbusiness"]) assert.ok(html.includes(text), text);
  assert.ok(html.indexOf('id="website-pricing-heading"') < html.indexOf('class="worker-introduction"'));
  assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(match=>match[1]),["/register"]);
  assert.doesNotMatch(html,/Where are you starting|entry-card|jobfray-builder/);
  assert.match(html,/Websites are free\. Seriously\./);
  for(const text of ["No setup fees.","No paid upgrades.","Got a skill, a trade, a craft, or a side hustle?","Turn it into something more."])assert.ok(html.includes(text));
  assert.doesNotMatch(html,/Simple, transparent pricing\./);
});
test("landing expresses its two purposes as separate blocks",()=>{
 const html=renderToStaticMarkup(createElement(HomePage));
 assert.match(html,/<div class="purpose-statements"><p>Free websites for independent workers\.<\/p><p>A simpler way for customers to find them\.<\/p><\/div>/);
});
test("application chrome is charcoal while the primary background stays soft white",()=>{
 const manifest=JSON.parse(readFileSync("app/manifest.webmanifest","utf8"));
 assert.equal(manifest.theme_color,"#36454F");assert.equal(manifest.background_color,"#FAF9F6");
 assert.match(readFileSync("app/layout.tsx","utf8"),/themeColor: "#36454F"/);
 assert.match(readFileSync("next.config.ts","utf8"),/source:"\/manifest.webmanifest".*no-cache/);
 assert.match(readFileSync("public/jobfray-sw.js","utf8"),/name="theme-color" content="#36454F"/);
});
for (const entry of businessEntries) test(`${entry.title} retains historical registration context compatibility`, () => {
  assert.equal(registrationHref(entry.context), `/register?entry=${entry.context}`);
  assert.equal(validEntryContext(entry.context), entry.context);
});

test("entry context is a bounded advisory allowlist and fails closed for malformed values", () => {
  for (const invalid of [undefined,null,"",[],["start"],{},"admin","START","../start","start&role=admin","x".repeat(10000)]) assert.equal(validEntryContext(invalid),undefined);
  assert.equal(onboardingContextKey,"jf:onboarding-entry:v1");
});
for (const [page, path] of [[StartPage,"/register?entry=start"],[OnlinePage,"/register?entry=online"],[GrowPage,"/register?entry=grow"],[LegacyMobilePage,"/register?entry=online"],[LegacyStorefrontPage,"/register?entry=grow"],[HowPage,"/find#fees"]] as const) test(`legacy page redirects directly to ${path}`, () => {
  assert.throws(() => page(), error => error instanceof Error && "digest" in error && typeof error.digest === "string" && error.digest.includes(`;${path};308;`));
});
test("all consolidated and registration routes retain the original PWA boundary", () => {
  for (const route of ["/","/dashboard","/admin"]) assert.equal(isInstallationRoute(route),true);
  for (const route of ["/register","/find","/for-businesses","/how-it-works","/start-a-business","/get-your-business-online","/grow-your-business","/sites/example"]) assert.equal(isInstallationRoute(route),false);
});
test("Discover discloses flat booking fees, free quotes and historical preservation", () => {
  const html=renderToStaticMarkup(createElement(PaymentDisclosures));
  assert.match(html,/flat.*\$3/);assert.match(html,/Quote requests are free/);
  assert.doesNotMatch(html,/\$2|\$4|\$5/);
  assert.match(html,/Customers pay businesses directly/);
  assert.match(html,/Later pricing changes do not recalculate historical transactions/);
  assert.doesNotMatch(html,/Private preview|Public customer Checkout remains disabled/);
  assert.match(html,/total payable to JobFray is shown before Checkout/);
  assert.doesNotMatch(html,/tax exemption|tax obligations|marketplace-provider obligations/);
});

test("public header is only home, sign in and existing canonical installation control", () => {
  const source=readFileSync("components/SiteShell.tsx","utf8"),header=source.slice(source.indexOf("export function SiteHeader"),source.indexOf("export function SiteFooter"));
  assert.equal((header.match(/<Link/g)??[]).length,1);assert.match(header,/<AccountNavigation/);assert.match(header,/canonicalHost=\{new URL\(siteOrigin\).hostname\}/);
  assert.doesNotMatch(header,/MobileNavigation|For businesses|How it works|Start for free/);
  assert.match(source,/mailto:helpdesk@rentfray.com/);
  assert.match(source,/Different company. Same people./);
  assert.doesNotMatch(source,/Differnt/);
});

test("Discover labels preserve query names while fee disclosures stay at booking", () => {
  const source=readFileSync("app/find/page.tsx","utf8");
  for(const label of ["What service do you need?","ZIP code","Find Local Workers"]) assert.ok(source.includes(label));
  for(const placeholder of ["Haircuts, lawn care, home cleaning...","Enter ZIP code"]) assert.ok(source.includes(`placeholder="${placeholder}"`));
  for(const name of ["q","zip"]) assert.ok(source.includes(`name="${name}"`));
  assert.doesNotMatch(source,/<LocateButton|Filter results|details className="discovery-filters"/);
  assert.doesNotMatch(source,/All modes|<option value="RENTAL"|<option value="RESERVATION"/);
  assert.doesNotMatch(source,/<PaymentDisclosures/);assert.match(readFileSync("components/core/RequestForm.tsx","utf8"),/\$3 booking fee/);
});
