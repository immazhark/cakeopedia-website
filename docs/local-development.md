# Local application foundation

**Current-state note (1 December 2026):** the foundation descriptions and counts below record the original 24 November milestone. The current site, live composition and verification commands are in `package.json`, `worker/live.ts` and the current handoff; the original “shell only” and “not wired” statements are historical. Activation and deployment remain independently gated.

Use Node 24.22.3 (recorded in `.node-version`). Exact direct versions and the npm lockfile
are committed. Astro 7.4.13 requires Node >=22.23.4; the selected Node 24 release satisfies
that. TypeScript 6.0.3 meets @astrojs/check 0.9.12's declared ^5 || ^6 peer range;
latest TypeScript 7 was deliberately not selected. Versions were checked against npm
package metadata on 24 November 2026. `npm ci` is the reproducible installation path.

## Commands

| Command | Result |
|---|---|
| `npm ci` | Install locked packages; no provider accounts/credentials needed |
| `npm run dev` | Static Astro preview at 127.0.0.1:4321 |
| `npm run dev:api` | Closed Worker on Wrangler's local development port |
| `npm run db:local` | Apply migrations to local D1 emulation only |
| `npm run check` | Astro diagnostics and strict Worker/test TypeScript |
| `npm test` | 18 synthetic D1 emulator/API tests; no real email/customer data |
| `npm run build` | Static HTML and local preview safeguards in dist/ |
| `npm run verify` | Type checks, API tests, build and built-output safety test |

The committed Wrangler configuration has a zero UUID placeholder, no account ID,
no routes, workers.dev disabled and preview URLs disabled. Always retain `--local`
for these database commands. No production resource exists by implication. Do not
run `wrangler deploy` or replace IDs without matching authority and provider gates.
Wrangler may print its own proxy warning in this execution environment.

## Boundaries and evidence

The public page is an intentionally labelled, non-indexable shell using system fonts
and no client JavaScript, photography substitutes, menu claims or structured data.
It is not the final Collection concept. robots.txt/_headers are supplementary controls;
noindex is not access control. Future shared previews require access protection.

`worker/enquiries.ts` is a dependency-injected API core; `worker/index.ts` does NOT
expose it. Every intake/private route returns 503; /health describes the disabled state.
Bot verification and request limiting are injected test adapters, not production controls.
No email is sent: two durable notification intents are queued per synthetic submission.
Outbox leases/retry policy now have local proof. The real sender, scheduler, operator
reconciliation, private inbox, owner workflow and retention remain future tasks. No secrets or environment file are required for this milestone.

Tests use Miniflare 4.20260730.0 and its real local D1 API. Wrangler 4.167.0 has its own
newer transitive emulator; local migration was tested through that CLI too. Neither is
proof of production Cloudflare consistency, quotas or delivery. Before wiring intake,
make D1 primary/session read consistency explicit and test deployed request races.

The schema is additive and transactional batches use parameterised statements. Removing
local state is destructive to local data; use only synthetic data and never import real
customer records here. No production rollback, backup or retention procedure is claimed.

## Verification recorded on 24 November 2026

`npm run verify`: type checks, 18 enquiry/outbox tests, static build and 2 built-output tests.
`npm run db:local`: 0001_enquiries.sql applied successfully to local emulator.
`git diff --check`: whitespace check. No cloud send/auth/performance/accessibility audit
or rendered visual approval is inferred from these checks. The GitHub workflow mirrors
`npm ci` and `npm run verify`; its remote result must be checked separately.

Sources: [Astro installation](https://docs.astro.build/en/install-and-setup/),
[D1 transactional batch](https://developers.cloudflare.com/d1/worker-api/d1-database/).

The concept/recovery iteration is documented in [iteration two](iteration-two.md).
The sender remains injected and offline; no public intake or scheduler is wired.

## Local verify gotcha
`astro build` loads the gitignored `.env.production`, which sets `PUBLIC_SITE_ENV=production`. That makes `tests/build.test.mjs` (which expects a noindex preview build) fail locally though CI passes. Run `PUBLIC_SITE_ENV=preview npm run verify` locally. Checked 2026-11-29: 302 unit, 10 build and 6 SEO tests pass that way.


### Windows clean verification mirror
`node scripts/verify-clean.mjs` uses a disposable local mirror. Generate approved media derivatives in the original owner-controlled checkout first (`npm run media`, which requires private provenance); the mirror copies `public/media` but excludes private originals, backup exports, browser profiles and private environment/config files. It removes stale root configuration files from the mirror and strips inherited public build flags, catalogue fetch URL and media-bypass flags for clean verification. An explicit `STAGING_BUILD=1` remains a separate local build step (not deployment), with only the staging config copied afterward. Earlier mirrors may already contain excluded private directories: inspect and handle those privately; this change intentionally does not delete them. Do not run backup or media-generation commands in this disposable clean-verification mode.

The mirror now rejects identical or nested source/destination paths (including canonicalized directory aliases) before any cleanup or `/MIR` copy. `STAGING_BUILD=1` requires the default full verification command; a custom partial check cannot produce a staging candidate. A missing destination parent or redirected destination fails safely. This is a local build only; deployment approval and strict original-media checks still apply.

The explicit closed staging build now overrides any stale enquiry flag with `PUBLIC_ENQUIRY_FORM=off` and performs the existing built-output tests followed by the strict media audit on its own `dist`. A failed check prevents a ready message. This is not permission to deploy; use the exact checked artifact under the existing approval gate.

### WebKit on Windows has no native date input
`scripts/ui-layout-audit.mjs` fails on Windows for WebKit on `/enquiry/` only, because Playwright's Windows WebKit build does not support the control. The application is not the cause: on an empty page with no site code (WebKit 27.2, 29 Dec 2026), `<input type="date">` reports `type` `text`, and so do `month`, `time` and `color`. Chrome and Firefox report `date`. Reproduce it from the repository folder:

`node -e "import('playwright-core').then(async({webkit})=>{const b=await webkit.launch(),p=await b.newPage();await p.setContent('<input type=date>');console.log(await p.evaluate(()=>document.querySelector('input').type));await b.close()})"`

The assertion stays as it is. Linux CI (`enquiry-engines`) is the proof for WebKit: 546 of 546 cases passed on `ff7e41d`. If a browser shows a text box, the form still refuses anything that is not a real `YYYY-MM-DD` date, in the page and again in the Worker. This is not a test on a real iPhone.

### Linux scratch verification
The clean-mirror script requires Windows Robocopy. On Linux, use a clean isolated checkout with no private environment files for local verification; this does not produce the operator staging candidate. If the checkout and system temporary directory are on different filesystems, Astro's production-output test can fail with `EXDEV` when moving assets. Create an ignored temporary directory on the checkout filesystem (`mkdir -p .cache/tmp`) and set `TMPDIR="$PWD/.cache/tmp"` for `npm run verify`. Do not change the test or suppress that error. CI's `SKIP_IMAGE_CHECK=1` is only an explicit incomplete-media test mode; run the separate strict `npm run check:media` on the actual release output with no bypass. Original media, private provenance and matching staging configuration are still required for staging readiness.
