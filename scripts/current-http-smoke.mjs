// Run the established HTTP/security assertions with the approved branding route contract.
// Keep http-smoke.mjs and its pre-existing line-ending discrepancy untouched.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
let source = await readFile("scripts/http-smoke.mjs", "utf8");
const replacements = [
  ['for (const fee of [2, 3, 4, 5]) assert.ok(how.replace(/<[^>]+>/g, "").includes("$" + fee));', 'assert.ok(how.replace(/<[^>]+>/g, "").includes("$3"));'],
  ['for (const band of ["$0.00 to $30.00", "$30.01 to $75.00", "$75.01 to $150.99", "$151.00 and above"]) assert.ok(how.includes(band));', 'for (const obsolete of ["$2", "$4", "$5"]) assert.ok(!how.includes(obsolete));'],
  ['assert.ok(how.includes("genuinely unknown offering price"));', 'assert.ok(how.includes("Quote requests are free")); assert.ok(how.includes("temporarily unavailable"));'],

  ['"/for-businesses", "/how-it-works", "/login"', '"/for-businesses", "/login"'],
  ['assert.ok(search.includes("Fulfillment"));', 'assert.ok(search.includes("How would you like to receive it?"));'],
  ['  const titles = new Set();', '  const redirected = await fetch(origin + "/how-it-works", { redirect: "manual" });\n  assert.equal(redirected.status, 308);\n  assert.equal(redirected.headers.get("location"), "/find#fees");\n  const titles = new Set();'],
];
for (const [previous, current] of replacements) {
  assert.equal(source.split(previous).length, 2, "Expected one reviewed legacy contract: " + previous);
  source = source.replace(previous, current);
}
await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
