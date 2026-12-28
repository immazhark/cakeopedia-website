# Production release checklist (CLOSED WORKER DEPLOYED; PUBLICATION GATED)

A closed production Worker has been deployed; custom-domain attachment and public launch have not been established. See the dated reconciliation in [handoff](handoff.md). Each remaining deployment, DNS change, publication, indexing or live activation requires its applicable explicit authorisation. Staging proof is not production proof.

## Ordered closure runbook (from the read-only Cloudflare audit of 24 Dec 2026)
**Status 29 Dec 2026:** done: step 1 (migration 0025, closed smoke 27/27 on `b108c38f`; staging is now closed on `055b1d4b`), step 2, step 3, step 4, the `routes` removal in step 7, and the schedule in step 11. Open: secrets (5), privacy approval (6), deploy and domain (7), 8, 9, 10, restore drill (11). Current versions are in [handoff](handoff.md).
State then: production Worker `ddc46354` (30 Nov), staging `33fc365c` (12 Dec); separate D1 databases; production has no GALLERY binding, no TURNSTILE_SECRET, no RESEND_API_KEY, no `gallery_items`; `day_orders` absent in both; no rebuild hook in either; intake and notifications off in both; no Worker custom domain on cakeopedia.com. Every step below needs its own explicit authorisation; none is granted by this document. Re-read the live state before each step.
1. **Staging first.** Merge the candidate to main, then `wrangler d1 migrations apply DB --remote --config wrangler.staging.jsonc` (applies 0025) **before** `wrangler deploy --config wrangler.staging.jsonc`. Check `/admin/api/health` reports `missingTables: []`. Run `scripts/staging-smoke.mjs` in closed mode, then the owner tries "Other orders".
2. **Production gallery bucket.** Create a private R2 bucket (no public access, no custom domain) and add `{ "binding": "GALLERY", "bucket_name": "<new>" }` to the gitignored `wrangler.production.jsonc`. Preflight now FAILS without it, or when it shares UPLOADS or a staging bucket. Confirm the R2 free-tier allowance on the actual account plan before calling it free.
3. **Operator config reconciliation.** The local `wrangler.production.jsonc` has `ADMIN_ENABLED "0"`, but deployed production runs `1` and preflight requires `1`. Set it to `"1"` (or record why not). Redeploying from the current file would close the owner area. The tracked template stays `"0"` by design (closed until Access is configured).
4. **Production migrations.** Take a D1 Time Travel bookmark (record it privately), then `wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc` (0023 to 0025 pending per the audit). Verify with health.
5. **Secrets.** `wrangler secret put TURNSTILE_SECRET` and `RESEND_API_KEY` (production values, distinct from staging). Optional `CATALOGUE_REBUILD_HOOK` only if a build hook is separately approved. Without it, the operator workflow is: owner publishes in admin (this saves and marks the change published, but the static pages do not change yet) → operator, on the PC with the approved media, sets `PUBLIC_SITE_ENV=production`, `CATALOGUE_URL=https://cakeopedia.com/api/catalogue` and `GALLERY_URL=https://cakeopedia.com`, then runs `npm run build` → **check the log says `catalogue: version N written` and `gallery: N photograph(s) written`** (if either URL is missing the pull is skipped without a word and the old prices or photos ship) → `check:release` → deploy → open the live page and see the change. A failed pull, build or check stops before the deploy, so the last good site stays live. These URLs work only once the domain is attached. Never print secret values.
6. **Strict release build.** `PUBLIC_SITE_ENV=production npm run build` with the approved media inputs and **no** `SKIP_IMAGE_CHECK`, then `npm run check:release`. It is expected to FAIL on the draft privacy notice until `privacyApproved` is set after owner and qualified review. Do not set it to get through.
7. **Closed deploy**, then domain and TLS (section 3). The `routes` entry was removed from the private `wrangler.production.jsonc` on 29 Dec 2026; do not add it back: `wrangler deploy` attaches a configured custom domain at once, and the production build is indexable, so the "closed" deploy would have published the site. Preflight now fails on it. Attach the domain in the dashboard as its own step. Save a private snapshot of the current apex records first. Preserve the MX, SPF, DKIM (`resend._domainkey`), `send.` and DMARC records.
8. **Access verification** on production: unauthenticated 302, forged JWT 401, non-operator 403 (section 1 step 3).
9. **Protected smoke:** `MODE=closed BASE=https://cakeopedia.com node scripts/staging-smoke.mjs`; confirm 503 on public writes and `/health` intake false.
10. **Synthetic notification** to the approved owner mailbox only, on staging (`CONFIRM_STAGING_MAIL=1`). A production notification test is a separate authorisation.
11. **Backups:** schedule `npm run backup` (D1 + UPLOADS + GALLERY stages); run an isolated restore drill with `scripts/backup-drill.ts` into throwaway resources and verify `checkRestore` (now requires `gallery_items` and `day_orders`) plus object counts in both buckets. Not yet done for real.
12. **Monitoring and rollback:** watch `/admin/api/health` (outbox age, failed communications, maintenance failures, missing tables). Rollback per section 5. Check Workers, D1 and R2 usage against plan quotas, and set budget alerts (alerts are not caps).

## Read-only reconciliation (28 Dec 2026)
- Public DNS: apex has two proxied A records and serves the registrar's parking page over HTTP; HTTPS times out. No `www` record. Mail records present: Cloudflare Email Routing MX and root SPF, `resend._domainkey`, DMARC `p=none`, and `send`, which now answers as a CNAME to a Resend host. Keep all of them, and snapshot them in the dashboard first, because public DNS hides proxied targets.
- The apex conflicts with a Worker custom domain, so those two A records must be replaced at the domain step.

## Read-only reconciliation (30 Nov 2026)
- Active production Worker version: `ddc46354-3cb2-4b02-8c96-4819ffec240f`; prior version `aefba47c-c139-468d-8769-6a461c594bbb`. Staging version `613d71df-7b7c-4421-a402-0f07b17c2861`. Git-to-deployment identity and authenticated staging acceptance remain unverified.
- Production live and notification flags are off; administration is enabled. RATE_SECRET is present by name; TURNSTILE_SECRET and RESEND_API_KEY are absent. Closed deploy and migrations are recorded in the handoff; actual production health remains unverified.
- Apex currently has two proxied A records, not the earlier A/AAAA pair. No www DNS records or cakeopedia.com Worker custom domain found. Re-read exact current records and save a private rollback snapshot before any authorised DNS mutation; do not publish proxied origin values or use the historical records as the rollback baseline. Preserve all email DNS records.
- Do not attach an indexable production build until publication/indexing is authorised. Do not repeat production migrations or deployment merely because the original checklist was written before the closed deploy.

## Historical observations (public DNS, 27 Nov 2026, read-only; superseded where noted above)
- `cakeopedia.com` and `www` resolve to Cloudflare proxy addresses (A + AAAA) whose origin we have not seen; the root answers **522** (origin unreachable). These look like placeholder records. A Workers custom domain cannot attach while a conflicting A/AAAA/CNAME exists. **Before cutover: record each existing root and www record (type, value, proxied) in the runbook, get the owner's OK, then replace them.** Never delete MX, TXT (SPF/DKIM/DMARC), Email Routing or Resend records.
- Mail: MX = Cloudflare Email Routing (3 hosts); root SPF is the Cloudflare routing include; Resend uses `send.` (SPF + feedback MX) and `resend._domainkey` (DKIM); DMARC is `p=none` (monitor only; tighten to `quarantine` only after a clean reporting period).
- Zone (reported, not re-verified): SSL mode Full; Always Use HTTPS off; Cloudflare HSTS off. App emits `Strict-Transport-Security: max-age=86400` only in production builds.

## 1. Before anything is deployed
1. `node scripts/verify-clean.mjs` green (hermetic: no .env files) from the exact commit to release; record commit and test counts. Run `node scripts/prod-preflight.mjs dist` on the actual closed production build; a missing build, alternate preview URL, stale open enquiry form or preview robots policy now fails preflight. This checks local artifacts and configuration, not remote deployment or owner authorization.
2. Production Turnstile secret, `RATE_SECRET` (64 hex), `RESEND_API_KEY` set as Worker secrets on the production Worker (names only in logs; `wrangler secret put`).
3. DONE 27 Nov 2026 (owner): production Access application for /admin and /admin/* (public site unrestricted); AUD in the gitignored production config. Still to verify live after the Worker is deployed, `ACCESS_AUD`/issuer/operators filled in the gitignored `wrangler.production.jsonc`. Verify: unauthenticated 302, forged JWT 401, non-operator 403 (use `scripts/staging-smoke.mjs` with explicit `MODE=closed` and `BASE=https://cakeopedia.com` only after approved publication). The script defaults to protected closed staging and refuses other targets. Positive staging tests require `CONFIRM_STAGING_WRITES=1` plus `MODE=open` or the separately approved closed-mode `PUBLISH=1` / `MAIL=1` options; never use these on production. Open mode also requires `CONFIRM_NOTIFICATIONS_OFF=1` after independently verifying the provider flag; the script checks authenticated manual-mail capability before intake and before the negative send probe. The separate staging mail test additionally requires `CONFIRM_STAGING_MAIL=1`, accepts only the approved owner mailbox and aborts on invalid drafts. Run publication and mail tests separately. A missing Turnstile or failed public submission is a failed smoke test, not an admin-created substitute.
4. D1 production: Time Travel bookmark, then `wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc` (all pending migrations; the tracked sequence includes 0022_erasure_ledger.sql). Verify tables with `/admin/api/health`.
5. Production site build: `PUBLIC_SITE_ENV=production`, real `PUBLIC_TURNSTILE_SITE_KEY`, `PUBLIC_ENQUIRY_FORM` stays off until launch.

## 2. First production deploy (closed)
`LIVE_ENABLED=0`, `ADMIN_ENABLED=1`, `NOTIFICATIONS_ENABLED=0`, `RETENTION_DAYS` unset, cleanup switches 1. Keep `workers_dev=false` and `preview_urls=false`; do not enable an alternate public host to smoke-test production. Verify the candidate on protected staging first. After separately authorized custom-domain attachment, run closed-mode production smoke tests and confirm 503 on public writes. Keep production unpublished until publication/indexing is explicitly authorized: the current production build is indexable by design, so use a protected preview for any earlier review.

## 3. Domain attachment and TLS
1. Owner approves replacing the current conflicting apex records after a fresh private rollback snapshot (historical values are not current).
2. Attach `cakeopedia.com` (and `www` redirect to apex) as Worker custom domains.
3. SSL/TLS: Full (strict) once the origin is Cloudflare itself (Worker custom domain); Always Use HTTPS on; Automatic HTTPS Rewrites on; min TLS 1.2.
4. HSTS: keep the app header (1 day) for the first week; then raise to 6 months; `includeSubDomains` and preload only by explicit owner decision (hard to undo).
5. WAF/edge: rate-limit rule on `/api/*` POST (volumetric; app limiter is a quota guard only); bot fight mode on; keep `/admin/*` behind Access.
6. Check live responses: `curl -sI https://cakeopedia.com/` for HSTS, nosniff, frame-ancestors, no X-Robots-Tag noindex; robots.txt and sitemap; `/health` shows intake false.

## 4. Launch (explicit owner authorisation only)
Before opening public intake, complete commercial/legal and owner acceptance, including the draft privacy review and an explicit mailbox retention/deletion procedure for full enquiry emails. Verify the latest form, notification and authenticated picture link with synthetic data on protected staging. A real owner notification on production is a separate authorization: use a controlled synthetic-only test and verify the recipient, then return to closed configuration if public launch is not authorized. Only after release approval set `PUBLIC_ENQUIRY_FORM=on`, rebuild, enable `LIVE_ENABLED=1` and the approved notification capability. Submit one authorized synthetic enquiry end to end (Turnstile, picture, owner view, erase); confirm the mailbox copy is handled according to the approved deletion procedure. Never enable automatic customer email.

## 5. Rollback
- Intake: `LIVE_ENABLED=0` + redeploy (owner area, catalogue and cleanup keep running).
- Site: redeploy the previous Worker version (`wrangler rollback`), or catalogue rollback in admin.
- Data: D1 Time Travel restore to the saved bookmark; erasure-after-restore per runbook section 6.
- DNS: restore the exact records in the private pre-cutover snapshot (never the superseded historical values).

## 6. Search consoles (after launch)
Google Search Console and Bing Webmaster Tools: add the domain property via a DNS TXT record on the Cloudflare zone (owner-owned account step), submit `https://cakeopedia.com/sitemap.xml`.


### Video playback release gate
The tracked production template requires both `/media/video/*` and `/atelier/video/*` in `assets.run_worker_first`. Reconcile these routes in the existing gitignored staging/production config locally before any separately authorised deployment; do not change resources, DNS, or deploy now. On protected staging, run `BASE=<approved-staging-origin> npm run check:media:origin` against the matching built output and verify every MP4 returns `206` for `Range: bytes=0-1`. The origin check now verifies status, Content-Range, Accept-Ranges and exact response length. The Studio surface was retired by the 30 Nov owner directive. Keep the media-origin contract for retained assets; verify playback only on any remaining approved customer-facing video surface. Cloudflare static assets do not provide partial-content responses without Worker routing (https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).


### Release artifact identity
Local preflight now requires the production Worker name and reviewed entry point, a separate staging Worker name, and an assets directory resolving to the exact existing directory inspected by the release command. Its reviewed Worker-first routes must be exact, not augmented by exclusions. Invalid private configuration produces a redacted error rather than a JSON parser excerpt. These checks do not validate deployed resources or authorize publication; reconcile local private configuration without committing credentials.


### Closed release candidate checks
The local production preflight requires the exact known production and staging Worker names, the protected staging origin, enabled production administration with public intake and notifications off, and the approved closed enquiry copy with no form or file input. Synthetic local fixtures verify this policy; this does not prove actual deployed identity or grant deployment permission.


### Media audit credential isolation
Direct and browser media verification validate the complete inventory before starting requests. Only the approved HTTPS staging and production origins or loopback are permitted; Access service-token headers are restricted to staging and require both fields. Unsafe absolute, protocol-relative, traversal or query-bearing media paths fail before network activity. Existing publication gates still apply to production verification. Use the approved operator browser for authenticated staging rather than creating new tokens solely for testing.
