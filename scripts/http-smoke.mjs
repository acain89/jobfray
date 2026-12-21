import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ingressTestSecret="synthetic-http-ingress-secret-".repeat(3);
const originalFetch=globalThis.fetch;
const fetch=(url,init={})=>{const headers=new Headers(init.headers);headers.set("x-jf-edge-secret",ingressTestSecret);headers.set("x-jf-client-ip","203.0.113.55");return originalFetch(url,{...init,headers});};
// Never inherit provider/database credentials into the smoke-test application.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) =>
    [
      "PATH",
      "SYSTEMROOT",
      "WINDIR",
      "COMSPEC",
      "PATHEXT",
      "TEMP",
      "TMP",
      "USERPROFILE",
      "APPDATA",
      "LOCALAPPDATA",
    ].includes(key.toUpperCase()),
  ),
);
const probe = net.createServer();
await new Promise((done) => probe.listen(0, "127.0.0.1", done));
const port = probe.address().port;
await new Promise((done) => probe.close(done));
const origin = `http://127.0.0.1:${port}`;
const configuredOrigin = process.env.JOBFRAY_PUBLIC_ORIGIN ?? "http://localhost:3000";
let log = "";
const server = spawn(
  process.execPath,
  [
    "--import",
    pathToFileURL(resolve("scripts/verification-network-guard.mjs")).href,
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    env: {
      ...env,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      JOBFRAY_PUBLIC_ORIGIN: configuredOrigin,
      JOBFRAY_EDGE_SECRET: ingressTestSecret,
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
server.stdout.on("data", (data) => {
  log += data;
});
server.stderr.on("data", (data) => {
  log += data;
});
try {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null)
      throw Error("Local server exited before readiness: " + log);
    try {
      const r = await fetch(origin + "/api/health");
      if (r.status === 200) {
        ready = true;
        break;
      }
    } catch {
      /* Wait for local server only. */
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  assert.ok(ready, "Local server ready");
  for(const path of ["/", "/api/core", "/api/worker", "/api/stripe/webhook", "/media/private", "/_next/static/nonexistent.js"]){
    assert.equal((await originalFetch(origin+path,{redirect:"manual"})).status,403,"direct origin blocked: "+path);
    assert.equal((await originalFetch(origin+path,{redirect:"manual",headers:{"x-jf-edge-secret":"forged", "x-jf-client-ip":"127.0.0.1", "x-forwarded-for":"203.0.113.55"}})).status,403,"spoofed ingress blocked: "+path);
  }
  assert.equal((await originalFetch(origin+"/api/health")).status,200,"public read-only health remains available");
  // Preserve the legacy redirect while keeping discovery focused on business results.
  const howRedirect = await fetch(origin + "/how-it-works", { redirect: "manual" });
  assert.equal(howRedirect.status, 308, "legacy How It Works is a permanent redirect");
  assert.equal(new URL(howRedirect.headers.get("location"), origin).pathname + new URL(howRedirect.headers.get("location"), origin).hash, "/find#fees", "exact compatibility destination");
  const howFollowed = await fetch(origin + "/how-it-works");
  assert.equal(howFollowed.status, 200);
  const howHtml = await howFollowed.text();
  assert.ok(!howHtml.includes('id="fees"'), "discovery omits repeated payment disclosures; booking retains them");
  assert.match(howHtml, /rel="canonical"[^>]*href="[^"]*\/find"/);
  const titles = new Set();
  for (const route of ["/", "/find", "/for-businesses", "/login", "/register", "/terms"]) {
    const r = await fetch(origin + route);
    assert.equal(r.status, 200, route);
    assert.equal(r.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    const html = await r.text();
    const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/);
    assert.equal(canonical?.[1] ? new URL(canonical[1]).toString() : undefined, new URL(route, configuredOrigin).toString(), route + " configured canonical");
    assert.match(html, /<h1/);
    assert.match(html, /Skip to content/);
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(title);
    assert.ok(!titles.has(title));
    titles.add(title);
    for (const match of html.matchAll(/<a[^>]*href="(\/[^"#?]*)"/g)) {
      const link = await fetch(origin + match[1]);
      assert.equal(link.status, 200, "working link " + match[1]);
    }
  }
  const siteAlias = await fetch(origin + "/sites/synthetic-business", {redirect:"manual",headers:{"x-forwarded-host":"forged.jobfray.com"}});
  assert.equal(siteAlias.status,308,"legacy website path redirects canonically");
  assert.equal(siteAlias.headers.get("location"),"https://synthetic-business.jobfray.com/","forwarded host cannot alter canonical destination");
  for (const route of [
    "/worker/dashboard",
    "/api/post/create",
    "/api/worker/billing/setup-intent",
  ]) {
    const r = await fetch(origin + route, {
      redirect: "manual",
      headers: { "x-forwarded-host": "forged.jobfray.com" },
    });
    assert.equal(r.status, 404, route);
  }
  assert.equal(
    (await fetch(origin + "/api/health", { method: "POST" })).status,
    405,
  );
  const health = await (await fetch(origin + "/api/health")).json();
  assert.deepEqual(health, {
    status: "ok",
    service: "jobfray",
    stage: "foundation",
  });
  const robots = await (await fetch(origin + "/robots.txt")).text();
  assert.match(robots, /Disallow: \/$/m);
  const search = await (
    await fetch(
      origin +
        "/find?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E&mode=RENTAL&fulfillment=MOBILE",
    )
  ).text();
  assert.ok(!search.includes('name="q"'),"obsolete keyword input is absent");
  assert.ok(!search.includes("<script>alert(1)</script>"));
  assert.ok(!search.includes('value="MOBILE"'));
  assert.ok(!search.includes('value="STOREFRONT"'));
  assert.ok(!search.includes("Filter results"));
  assert.ok(!search.includes("Use my location"));
  assert.ok(search.includes('name="zip"'));
  const invalidZIP=await (await fetch(origin+"/find?zip=%3Cscript%3Ealert(1)%3C%2Fscript%3E")).text();
  assert.ok(!invalidZIP.includes("<script>alert(1)</script>"));
  assert.ok(invalidZIP.includes("five-digit ZIP"));
  assert.ok(!/<select[^>]*name="mode"/.test(search),"retired commerce mode selector stays removed");
  for(const retired of ["RENTAL","QUOTE","RESERVATION"])assert.ok(!search.includes('value="'+retired+'"'),"retired option absent: "+retired);
  const how = await (await fetch(origin + "/booking-fee")).text(),disclosures=how.replace(/<[^>]+>/g,"");
  assert.match(disclosures,/Booking an appointment costs \$3/i);

  assert.match(disclosures,/quote requests are free/i);
  assert.match(disclosures,/Accepting a quote alone creates no charge/);
  assert.match(disclosures,/Workers independently collect all service payments/);
  for(const retiredBand of ["$0.00 to $30.00","$30.01 to $75.00","$75.01 to $150.99","$151.00 and above"])assert.ok(!how.includes(retiredBand),"historical tier must not be advertised as current");
  console.log(
    "PASS: public HTML, navigation, fees, escaped filters, fail-closed owner/tenant routes, old-route removal, health, indexing headers and robots; no provider or DB access.",
  );
} finally {
  if (server.exitCode === null) {
    const exited = new Promise((done) => server.once("exit", done));
    server.kill();
    await exited;
  }
}
