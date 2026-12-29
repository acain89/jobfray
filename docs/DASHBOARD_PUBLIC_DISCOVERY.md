# Dashboard recovery and public discovery

Assignment 4 adds no dependency, Prisma schema change, migration, background service, environment variable, or recurring infrastructure. It does not activate indexing, change environment files, configure Render/DNS, or submit anything to search engines.

## Dashboard initialization

Assignment 3 already gave the shared session bootstrap a 15-second fetch timeout and in-flight deduplication. Dashboard still lacked a rejection handler and bounded workspace retrieval. Setup retrieval had an error message but no in-place recovery. The session API also swallowed persistence failures and returned an anonymous result.

Dashboard and initial onboarding reads now use the shared `RecoverableRead` lifecycle through `useRecoverableRead`. An overall 20-second deadline covers session plus workspace initialization. GET fetches and response-body reads share a 15-second deadline, including jobs/quote reads that already have error/retry controls. Component-owned fetches also receive an abort signal. Mutation requests are never automatically replayed. Duplicate reads reuse the pending promise; generation fences reject stale results even if a loader ignores cancellation. Unmount cancels queued/pending work, and every rejection is handled. There is no automatic retry loop.

Temporary failures show “We couldn't load your dashboard.” and “Try again”; setup uses “We couldn't load your saved setup.” A retry displays a status message and cannot submit duplicate reads. A genuine HTTP 401 or authoritative signed-out result shows a sign-in action. An outage is never described as a deleted account or bad credentials. A suspended business retains its existing unavailable/suspended dashboard state. Valid business-less accounts enter onboarding, with Assignment 3 account settings still available.

Existing loaded data stays mounted across recoverable refresh failures, preserving unsaved forms. Authentication invalidation clears private workspace data and fences outstanding reads. The header keeps previously known session information during temporary failures and receives successful bootstrap updates after in-place retry. The update event contains only a signed-in boolean, not CSRF or private account data. The server bootstrap classifies only explicit authentication failures as anonymous; database failures remain server errors.

## Policy navigation

`policyLinks` defines the current `/terms` and `/terms#privacy` destinations. Public business sites use the existing server-configured platform origin, so production business hosts link to `https://jobfray.com/terms#privacy`; local sites link to their local platform origin. Builder previews remain platform-relative. Platform footers share the same paths.

Legacy `/privacy` requests permanently redirect to the configured platform Privacy heading, including on business hosts. No duplicate policy document is created. Policy wording, archived releases, consent version identifiers, and previously recorded agreement evidence are unchanged. The heading has a scroll margin so fixed navigation does not cover it.

## Sitemap and robots strategy

Both `/sitemap.xml` and `/robots.txt` use request-time Next.js Route Handlers. The proxy preserves the owning business host for those two paths instead of redirecting them to the platform. Canonical `www` and legacy business-path redirects keep their existing behavior.

When indexing is explicitly permitted, the platform sitemap contains only:

- `https://jobfray.com/`
- `https://jobfray.com/for-businesses`
- `https://jobfray.com/find`
- `https://jobfray.com/booking-fee`
- `https://jobfray.com/terms`

Query combinations, authentication, dashboards, setup/editor/admin pages, private quotes, checkout/recovery/confirmation pages, APIs, archived policy duplicates, and token-bearing URLs are absent. Page metadata uses the same public platform allowlist; private pages retain noindex even in an enabled release.

Each eligible `business.jobfray.com/sitemap.xml` contains exactly `https://business.jobfray.com/`. The platform sitemap never lists tenant hosts, and tenants never list other tenants or `/sites/[slug]` fallbacks. This follows the sitemap single-host rule without depending on cross-site ownership submissions.

Business eligibility requires a valid routable hostname, `PUBLISHED` status, published content, and an existing verified owner without `deletedAt`. Unknown, draft, unpublished, suspended, deleted, and retired businesses are excluded. The public-page projection uses the same owner/publication eligibility check. Assignment 27 makes directory participation mandatory; historical opt-out flags no longer exclude an eligible published business. Suspended internal fixtures remain excluded through their status; no business-name or ID exception list exists. Directory inclusion does not mean external indexing: the current product has no separate business search-engine opt-out, and existing public-site metadata does not equate directory participation with indexing. This implementation preserves that separation; it does not add a new worker preference.

No public aggregate modification timestamp exists on `JfBusiness`, and public content also depends on services and other records. Sitemap `lastmod` is therefore omitted instead of inventing generation/build/creation timestamps. A future verified aggregate public-content timestamp could be emitted without changing URL ownership. Existing published edits are read immediately without manual republication.

## Activation matrix

| State | Sitemap | robots.txt |
| --- | --- | --- |
| Existing indexing flag off | 404, no URL list | Disallow all, no sitemap reference |
| Local development / sandbox / preview origin | 404 | Disallow all |
| Unverified or test-provider release | 404 | Disallow all |
| Approved production platform | Five canonical URLs | Public crawl rules, private exclusions, platform sitemap reference |
| Approved eligible business | Its canonical root only | Allow root only, disallow other paths, its own sitemap reference |
| Unknown/unpublished/suspended/deleted business | 404 | Disallow all, no sitemap reference |
| Business persistence unavailable | 503, no stale URL list, Retry-After 60 | 503, disallow all, Retry-After 60 |
| Unrelated/malformed host | Trusted ingress rejection or 421 | Trusted ingress rejection or 421 |

Eligibility additionally requires production Node mode, `JOBFRAY_PROVIDER_ENV=production`, both existing release verification flags, canonical `JOBFRAY_PUBLIC_ORIGIN=https://jobfray.com`, the existing canonical base host, and no sandbox. Successful opted-in discovery documents use `X-Robots-Tag: noindex` without `nofollow`; the documents themselves are not search landing pages, while discovery of their canonical entries is permitted. Disabled and denied responses retain `noindex, nofollow`. No flag is enabled by this code. Robots directives are not an authorization mechanism; all existing ingress, session, receipt, quote, and media boundaries remain.

## Caching and scale

Discovery handlers are force-dynamic and return `Cache-Control: private, no-store`. They retain no cross-request host or eligibility cache, avoiding cross-business reuse and stale publication/deletion decisions. The platform sitemap uses no database. A business sitemap/robots request performs one indexed unique-slug query with `LIMIT 1` and one account primary-key read in a short read transaction. It does not load offerings, media, customer records, audit history, or other businesses; it makes no geocoding/provider call.

Work per request remains constant at 100, 1,000, 10,000, or 100,000 businesses. This is an architectural bound, not a load-test measurement. Because each independent host has one public page, no multi-file sitemap index or 100,000-business aggregation is needed. Existing edge protection and database pool sizing remain relevant to crawl traffic. If caching is introduced later, invalidation must cover publication, suspension, owner deletion, and host identity before relaxing this policy.

## Owner-controlled production rollout

Keep indexing disabled until separately approved launch readiness, policy review, canonical DNS/wildcard TLS, trusted ingress, privacy/eligibility exclusions, actual public pages, and production database/provider readiness have been verified. Private preview/maintenance controls must be reviewed separately. Ensure build-time headers and runtime metadata agree on the indexing flag during a coordinated approved deployment. Do not activate indexing just because local tests pass.

No new Render configuration is required. Existing public-discovery paths must be forwarded by the established wildcard edge/origin routing; verify that behavior before eventual activation. No live routing configuration was changed. Search Console submission and ownership verification, if later desired, require separate owner authorization. Sitemap implementation does not establish indexing or ranking success.

References: [installed-version Next route conventions](https://nextjs.org/docs/app/building-your-application/routing/route-handlers), [sitemap single-host protocol](https://www.sitemaps.org/protocol.html), and [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap). Installed Next.js documentation was reviewed before implementation.
