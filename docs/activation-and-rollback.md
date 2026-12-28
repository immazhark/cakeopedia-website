# Activation and rollback (one page)

Status: **launch hold in force.** Nothing here is authorised yet; each step needs its own explicit approval, given by the owner or sponsor on its own. This page orders the steps and says what has been proven. Detail and historical notes stay in [production-release-checklist](production-release-checklist.md) and [operations-runbook](operations-runbook.md); the checklist's live-state facts (Worker versions, DNS records) are dated, so re-read them before acting. No credentials belong in this file.

Proof labels: **STAGING** = run against protected staging. **LOCAL** = automated tests or local browsers only. **UNTESTED** = never run; do it on staging first where possible.

## Before anything (all gates)
| # | Step | Proof |
|---|---|---|
| 1 | Owner answers and finished-site approval: DONE 16 Dec 2026. Still open: legal review of the policy wording, food handler certificate. | Not a technical step; open |
| 2 | Clean release candidate: `node scripts/verify-clean.mjs` green from the exact commit, then `node scripts/prod-preflight.mjs dist` on the production build. Record commit and test counts. | LOCAL / STAGING (staging build path) |
| 3 | Re-read the live production state (Worker version, flags, secrets by name, DNS records) and save a private DNS rollback snapshot. | UNTESTED for this release |

## Activation order
Each step is separate; stop and check after every one.
1. **Production data and storage.** Time Travel bookmark of the production D1, then apply all pending migrations (including `0023_gallery.sql`, `0024_closed_outcome.sql` and `0025_day_orders.sql`) with `wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc`. Create the private gallery R2 bucket and add its `GALLERY` binding in the gitignored production config (template: `wrangler.production.example.jsonc`). Apply migrations **before** deploying code that reads them. Proof: STAGING (0023 and 0024 applied there, health and smoke passed). Production: UNTESTED.
2. **Secrets: DONE 29 Dec 2026** for `TURNSTILE_SECRET`, `RATE_SECRET` and `RESEND_API_KEY`, stored in an undeployed version (`scripts/turnstile-import.ts`, `scripts/resend-import.ts`). Do not use plain `wrangler secret put` before the closed deploy: it deploys at once. `CATALOGUE_REBUILD_HOOK` waits for a build service. Never plain variables. Proof: LOCAL (a test rejects secrets as plain variables).
3. **Closed production deploy**, with the upload, verify, deploy sequence in `production-release-checklist.md` step 7. The private config has no `routes` entry (removed 29 Dec 2026; preflight fails if it returns). This deploy has no web address, so steps 4 and 5 can run only after step 6. `LIVE_ENABLED=0`, `NOTIFICATIONS_ENABLED=0`, `ADMIN_ENABLED=1`, `RETENTION_DAYS` unset, cleanup switches on. Candidate first on protected staging. Proof: STAGING (closed smoke passes); production deploy UNTESTED for this release.
4. **Owner area check** behind Cloudflare Access: unauthenticated request redirected, forged token refused, approved email works, Photos, Prices, Calendar and order screens load, health route is clean. Proof: STAGING (the smoke run signed in through Access with a human login and the admin API checks passed); the owner has not tried it.
5. **Photo rebuild hook.** Choose the build service, create its deploy hook, store the URL as `CATALOGUE_REBUILD_HOOK`. The build must set `CATALOGUE_URL` and `GALLERY_URL` to the live public `/api/catalogue` and `/api/gallery`. Publish a synthetic photo and confirm `rebuild: ok` and that it appears. Any build failure leaves the last good site live. Proof: the pull script against a mock only; the hook itself UNTESTED (no build service exists yet).
6. **Domain attachment and TLS. This is publication:** the production build is indexable, so the site is public and open to search engines from this moment. There is no build that is public but hidden from search. Explicit owner approval, after the fresh DNS snapshot: attach `cakeopedia.com`, `www` to apex, Full (strict), Always Use HTTPS, then edge rate-limit on `/api/*` POST. Check response headers and that `/health` shows intake off. Proof: UNTESTED.
7. **Open public enquiries and email** (separate explicit owner authorisation, last): set `LIVE_ENABLED=1`, enable the form build, then `NOTIFICATIONS_ENABLED=1` after a synthetic enquiry, a real photo upload and an owner email have worked end to end. Proof: the enquiry flow and draft retention LOCAL in Firefox and WebKit; intake and email on real providers UNTESTED.
8. **Search consoles** after launch (DNS TXT, submit sitemap). UNTESTED.

## Rollback (fastest first)
| Problem | Action | Proof |
|---|---|---|
| Enquiries misbehave | `LIVE_ENABLED=0` and redeploy. Owner area, catalogue and cleanup keep running. | LOCAL (flag gates) |
| Bad email behaviour | `NOTIFICATIONS_ENABLED=0` and redeploy. Queued notices wait. | LOCAL |
| Bad site build | Redeploy the previous Worker version (`wrangler rollback`). | UNTESTED |
| Wrong prices | Roll back the catalogue in the owner area (append-only snapshots). | LOCAL |
| Wrong photo | Remove it in the Photos tab (public routes stop serving it at once; the static pages follow the next rebuild). | STAGING (add, publish, remove proven) |
| Bad data change | D1 Time Travel restore to the saved bookmark, then erase again per the runbook. | UNTESTED for this release |
| DNS problem | Restore the exact records from the private snapshot, never the old historical values. | UNTESTED |

Production migrations 0023 to 0025 and the gallery bucket are done (25 Dec 2026): skip those parts of step 1. Migrations 0023, 0024 and 0025 only add tables and a nullable column; rolling code back leaves them harmless. Do not drop them.

## Stays closed until each approval is given
Public enquiries, customer email, indexing, the domain, and the policy wording. The site is **not** launch-ready.
