# Targeted legal-policy revision — December 9, 2026, revision 2

Legal approval remains pending. Checkout was not activated, and production configuration was not changed. This report records implementation and local validation, not a legal opinion or production acceptance.

## Authorized revisions

1. Added independent-worker/service liability provisions covering conduct, workmanship, service delays or nonperformance, property damage, personal injury, and customer-worker disputes. Preserved nonwaivable liability, mandatory consumer protections, legal remedies, refunds, and JobFray's own payment, privacy, and security obligations. No monetary liability cap was introduced.
2. Added Texas governing law, optional informal dispute resolution, and court-based remedies subject to applicable jurisdiction, venue, and mandatory consumer protections. No mandatory arbitration, class-action waiver, exclusive county, shortened deadline, or pre-suit waiting requirement was introduced.
3. Added a contractual requirement that customers entering binding bookings be at least 18 and legally capable of contracting, including authority when booking for another party. Existing worker eligibility requirements remain unchanged. This is a policy representation accepted through the existing mandatory consent mechanism; no date-of-birth collection or separate age-verification functionality was added.
4. Corrected the ZIP-only discovery permission description after inspecting the current discovery interface; aligned review eligibility, reporting, moderation, public display, and historical retention statements with the existing implementation; removed the requested destructive-retention sentence from the current policy; and applied Oxford commas throughout the revised policy.

The $3 fee, cancellation and refund rules, privacy protections, and mandatory affirmative payment consent mechanism are preserved. Financial policy constants and booking/reconciliation logic were not changed. The copied financial disclosure differs only in Oxford-comma punctuation. No existing records, accounts, or consent evidence were modified.

## Versioning and historical evidence

Effective date: December 9, 2026 (revision 2).

- Terms: `jf-terms-v3-2026-12-09`.
- Privacy: `jf-privacy-v3-2026-12-09`.
- Cancellation/refund policy: `jf-cancellation-refund-v2-2026-12-09` (rules unchanged; punctuation and versioned document reference updated).
- Booking consent: `jf-booking-consent-v2-2026-12-09` (statement unchanged).
- Current immutable archive: `/terms/versions/2026-12-09-r2`.

The November 28 and original December 9 archives remain unchanged. The prior release tuple, statement, and URL remain registered for historical acceptance validation. New acceptance must use the current identifiers; existing valid recorded acceptance can still support its corresponding existing payment attempt. The PostgreSQL regression verifies persistence, immutable historical evidence, and payment binding.

Exact statement: “I agree to JobFray's Terms of Service and Cancellation & Refund Policy.” Both policy names remain accessible links. The checkbox remains initially unchecked and required. Existing server-side enforcement and immutable acceptance/payment-attempt association remain unchanged.

## Exact changed-file inventory and scope mapping

| File | Authorized purpose |
| --- | --- |
| `app/terms/page.tsx` | Requested legal provisions and policy corrections. |
| `app/terms/versions/2026-12-09-r2/page.tsx` | Immutable archive of this release, preserving earlier text. |
| `lib/policies/booking-consent.ts` | New policy identifiers/archive link; retained prior release evidence. |
| `tests/policy-consent.test.ts` | Revised-policy assertions and historical-consent regression. |
| `scripts/phase3-smoke.mjs` | Update synthetic acceptance identifiers to the current release. |
| `scripts/policy-consent-browser.mjs` | Update synthetic acceptance identifiers and expected archive link. |
| `docs/POLICY_TEXT_2026-12-09_R2.md` | Complete revised policy and exact consent for owner review. |
| `docs/LEGAL_POLICY_REVISION_2026-12-09_R2.md` | Implementation, validation, scope, and deployment report. |

No schema or migration changes. No dependencies, infrastructure, release gates, financial rules, worker eligibility, dashboard, styles, layouts, or unrelated functionality changed. RF and RFL were not touched. Bob's Burgers and all production records were not accessed or modified.

## Legal drafting references

These sources informed the savings provisions; they do not constitute adviser approval or a determination that every provision is enforceable:

- [Texas DTPA, including Section 17.42](https://tcss.legis.texas.gov/resources/BC/htm/BC.17.htm).
- [Texas jurisdiction and venue provisions, Chapter 15](https://tcss.legis.texas.gov/resources/CP/htm/CP.15.htm).
- [Texas age of majority, Section 129.001](https://tcss.legis.texas.gov/docs/CP/htm/CP.129.htm).

## Validation

All runtime tests use isolated synthetic fixtures; external provider transport is mocked or blocked. These checks do not establish production payment readiness or legal approval.

- Strict ESLint (`--max-warnings=0`): passed.
- TypeScript (`tsc --noEmit`): passed.
- Prisma validation: passed with a nonconnecting, dummy loopback database URL.
- Production build: passed; 34 static pages generated, including the new archive.
- Focused consent tests: 7/7 passed, including current/archive parity, explicit acceptance enforcement, payment binding, and prior-release evidence preservation.
- Disposable PostgreSQL consent acceptance: 7/7 passed; historical migration/catalog and financial-record integrity checks passed. The owned disposable cluster was stopped and removed.
- HTTP acceptance: passed.
- Application HTTP regression: passed, including synthetic idempotent payment/confirmation and free-quote payment rejection.
- Direct/resumed booking browser acceptance: passed; five accessibility scans at 320, 390, 768, and 1280 pixels plus resumed consent reported zero violations and no page errors.
- Quote-to-appointment browser acceptance: passed; five accessibility scans reported zero violations, with no page or console errors. Fixed/range quote authorization, fulfillment, disabled Checkout, refresh, isolated enabled payment, and duplicate protection were exercised.
- PWA browser checks: passed; no manifest, installability, console, or responsive errors. Native/iOS events were simulated; physical installation was not claimed.
- Scope assertions: passed for identical revised/archive body, punctuation-only financial disclosure differences, and unchanged prior archives, prior review copy, financial constants, and schema.
- Full application regressions: 607/607 passed; no failures, skips, or cancellations.
- PWA installation regressions: 38/38 passed; no failures, skips, or cancellations.

## Final scope audit

Inspected the complete eight-file inventory and Git diff. Every modification maps to the four authorized policy corrections, release versioning/history preservation, or their validation and review documentation. Earlier policy archives and financial constants are unchanged; automated comparisons confirmed that the copied fee/refund disclosure differs only in punctuation. No unauthorized changes were present to revert. `git diff --check` passed. Legal approval remains pending, and Checkout activation remains unauthorized by this revision.

## Deployment and remaining requirements

No production migration is needed. Deploy the accompanying Git commit using the existing authorized deployment process, with Checkout and legal release gates unchanged. No Render or Stripe changes were performed. Owner/adviser review and explicit legal approval remain required before commercial payment activation. Production rendering and policy-link acceptance should be checked after deployment without initiating a live charge.
