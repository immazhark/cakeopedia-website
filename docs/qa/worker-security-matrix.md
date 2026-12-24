# Worker route security matrix (T01) — 12 December 2026

Basis: main `0d8530e` plus branch `fix/gallery-cap-atomic`. Labels: **VERIFIED** = a test in `tests/` or a command run here proves it; **INFERRED** = read from source only; **UNVERIFIED** = needs a real provider or authenticated remote access.

Entry: `worker/index.ts` → `worker/live.ts`. Anything not listed returns the closed 503 JSON (`closed()`), never an asset or stack trace. `/health` exposes three booleans and a stage string only.

| Route | Methods | Auth | Origin / CSRF | Input and limits | Cache | Abuse control | Label |
|---|---|---|---|---|---|---|---|
| `/health` | GET | none (booleans only) | n/a | none | no-store | none needed | INFERRED |
| `/media/video/*`, `/atelier/video/*` | GET, HEAD | none (public static) | n/a | Range parser in `media-range.ts` | per asset | edge | VERIFIED (`media-range.test.ts`) |
| `/api/catalogue` | GET | none, published snapshot only | n/a | none | public, short | edge | VERIFIED (`catalogue-publication.test.ts`) |
| `/api/gallery`, `/api/gallery/<id>/image` | GET only (405 + `Allow`) | none, `status='published'` only; id regex `g-[0-9a-f]{8}` | n/a | bound params | public max-age 60, nosniff | edge | VERIFIED (`gallery.test.ts`: drafts 404) |
| `POST /api/enquiries` | POST only | Turnstile token, single use, not spent on exact replay | `Origin` must equal site origin (403) | JSON only (415), 12 KiB streamed cap (413), strict validator, creation ids allowlisted | no-store, nosniff | DB rate limiter: attempts cap, per-client, global; client key from `CF-Connecting-IP` only | VERIFIED (`enquiries.test.ts`, `rate-limit.test.ts`, `rate-limit-d1.test.ts`, `enquiry-engines`) |
| `POST /api/uploads` | POST | Turnstile opens a 1 h session per submission | `Origin` (403) | `X-Submission-Id` UUIDv4, MIME allowlist, body capped by streamed bytes (not the header), magic-byte inspection and re-encode in `image.ts`, 3 per submission, 200 per day, 20 sessions per client per day | no-store | rate limiter scope `upload` | VERIFIED (`uploads.test.ts`) |
| `DELETE /api/uploads/<id>` | DELETE | possession of the submission id + session | `Origin` | UUID | no-store | rate limiter scope `delete` | VERIFIED |
| `/admin/api/*` (all) | per route | Cloudflare Access JWT on **every** call: RS256 only, `kid` must match exactly one JWKS key, signature, `iss`, `aud`, `exp`, `nbf`, operator allowlist (401 / 403 / 503) | non-GET needs `Origin` = site origin **and** `X-Cakeopedia-Admin: 1` (403) | per route, see below | `out()` sets no-store + nosniff | Access is the gate; operators are an explicit list | VERIFIED (`access-jwt-hardening.test.ts`, `access-keys.test.ts`, `auth-status.test.ts`) |
| `/admin/api/health`, `/health/storage` | GET | as above | — | none | no-store | — | VERIFIED (`health.test.ts`) |
| `/admin/api/enquiries` (list, detail, status) | GET, POST status | as above | as above | keyset pagination, limit ≤ 50, ids UUID, body ≤ 16 KiB, status/outcome allowlists, compare-and-set insert | no-store | — | VERIFIED (`attention`, `enquiries`, `amendments-2026-12`, `balance-dst` tests) |
| `/admin/api/uploads/<id>` | GET only | as above | — | UUID; only attached, non-deleted rows | private, no-store, sandbox CSP, nosniff | — | INFERRED + `image.test.ts` |
| `/admin/api/gallery*` | GET POST PUT DELETE | as above | as above | category/alt allowlists, 5 MB image inspected, cap enforced inside the INSERT | no-store; image preview private | cap 300 | VERIFIED (`gallery.test.ts`, 6 tests) |
| `/admin/api/catalogue*`, `/menu*`, `/orders*`, `/communications*`, `/erase*` | per route | as above | as above | bounded bodies, integer cents, date/time validators, optimistic concurrency | no-store | erasure is idempotent and ledgered | VERIFIED (matching test files) |

## Checks the task asked for

- **Expired / wrong issuer / wrong audience / bad signature / alg none / forged identity / non-operator:** VERIFIED in `tests/access-jwt-hardening.test.ts`. `inspect()` rejects every one before the operator lookup; a valid identity that is not an operator is 403, never 401, so the cases stay distinguishable to the owner but give an attacker nothing.
- **Key rotation:** JWKS is cached 60 s, failed refreshes never fall back to stale keys, a refresh failure is 503 (our side), duplicate `kid` is rejected. VERIFIED (`access-keys.test.ts`). Consequence: up to one minute of denied access after a rotation, by design.
- **Database queries:** every statement in `worker/*.ts` binds values. The only interpolations are (a) module constants (`CURRENT`, `OUTCOME`, `COLS`, `QUOTE_DEPOSIT(n)` with literal `?N` arguments), (b) lists of `?` placeholders built from a validated array length (`store.ts`, `uploads.ts`), and (c) `reapplyErasureSql` in `erase.ts`, which refuses anything but `REFERENCE` (`^CK-[A-Za-z0-9-]{4,90}$`), a safe-integer timestamp and a three-value `source` before building text. Read by hand for every `${` hit (INFERRED); `tests/erasure-reapply.test.ts` proves the ledger parser rejects `CK-x'; DROP TABLE...` lines before they reach (c).
- **CORS:** no CORS headers are emitted anywhere, so cross-origin browsers cannot read responses. Same-origin only. INFERRED (grep for `Access-Control` finds none).
- **Information exposure:** errors are fixed codes; the enquiry route returns `receipt_unconfirmed` for any storage failure; no stack or SQL reaches a response. INFERRED.

## Defect found and fixed

- **Gallery cap race (medium; owner-only route behind Access).** Five simultaneous uploads at 299 rows were all accepted (304 rows) because the count and the insert were separate statements. Reproduced first by a failing test, fixed by moving the cap into the INSERT. The row is now written before the object, so an id collision cannot overwrite another photo, a failed object write removes its row, and a replace that loses a race to a delete removes its own object. Tests: `tests/gallery.test.ts` (concurrent upload, failed object write).

## Not proven here

- Real Cloudflare Access issuer, real JWKS and real operator emails: UNVERIFIED (staging smoke with the owner login is still pending).
- Production edge rate rules and `CF-Connecting-IP` behaviour behind the real edge: UNVERIFIED.
- Result: no unresolved critical or high-severity vulnerability found by this review. This is a source and local-test finding, not a penetration test.

## Dependency audit (T12) — `npm audit`, 12 December 2026

Four moderate findings, one chain: `astro >=5.16.0 → svgo → css-select → css-what 2.0.0–8.0.0`.
Advisories: GHSA-4x64-245j-54h4 (raw CSS delimiters re-emitted, selector scope escape), GHSA-2xp8-p559-r942 (deeply nested selectors overflow the parser stack), GHSA-9j36-46c5-8qff (serialising deeply nested selector ASTs exhausts the stack).
Exposure: build time only; `svgo` optimises this repository's own SVG files, and none of the three advisories applies unless an attacker can supply CSS selectors or an SVG to the build. Nothing in the Worker or the shipped pages loads these packages (INFERRED from the dependency path). The only offered fix is `npm audit fix --force`, which installs `astro@5.15.9`, a downgrade of a major build dependency. Decision: do not downgrade, do not suppress; re-check when Astro or svgo ships a patched `css-what`. `npm audit --audit-level=high` is the release gate and is expected to pass.

**Update 24 December 2026:** a new HIGH advisory set on `domutils <=4.0.2` (deep-nesting DoS) arrived through the same `svgo → css-select@6` chain and failed the `--audit-level=high` gate. No upstream release fixes it (svgo 4.1.0, the latest, still pins `css-select ^6`). Reachability: Astro imports svgo lazily, and only when `svgoOptimizer` is configured; `astro.config.mjs` does not configure it, so svgo never runs in this build. Fix: a scoped `overrides.svgo` in package.json pins `css-select 7.0.0` and `css-what 8.1.0` (bringing `domutils 4.1.2`), touching only svgo's subtree. Result: `npm audit` 0 vulnerabilities (the four moderates above are also cleared); svgo `optimize()` with `preset-default` and `inlineStyles` still works. Remove the override once svgo depends on `css-select >=7`.

## Notification integrity (T03) — 12 December 2026

All results below are from the synthetic Miniflare D1 and fake transports; no real mail was sent.

| Requirement | Evidence | Label |
|---|---|---|
| Overlapping workers send once | `outbox.test.ts` "concurrent dispatchers acquire only one send lease" (8 dispatchers, 1 send); `notification-scheduler.test.ts` "overlapping scheduler runs cannot send the same event twice" | VERIFIED |
| Retry bounded; quota delay cannot cross the 23 h dedup window | `outbox.test.ts` "retries are bounded…", "temporary failure honours quota delay and uses the same event key" (`maxAttempts` 6, backoff capped at 1 h) | VERIFIED |
| Lease expiry recovery keeps the provider key | `outbox.test.ts` "expired lease recovers after a crash without changing its provider key" | VERIFIED |
| Fenced completion (stale worker cannot overwrite) | `outbox.test.ts` "stale dispatcher cannot overwrite a newer lease result"; `finish()` requires `state='leased'`, matching token and unexpired lease | VERIFIED |
| Ambiguous provider outcome never becomes a false "failed" | `outbox-uncertainty.test.ts` (3 tests): a later permanent rejection after an earlier uncertain attempt goes to `reconcile`, not `failed` | VERIFIED |
| Provider timeout / thrown error | `dispatch()` maps any throw to `unknown`; `resend-transport.test.ts` | VERIFIED |
| Frozen snapshot, no payload for skips, oversize rejected | `notification-snapshot.test.ts` | VERIFIED |
| Disabled notifications | `maintenance.test.ts`, `maintenance-runtime.test.ts` (state `disabled`, no provider call) | VERIFIED |
| Erasure removes pending notification data | `orders.test.ts` ~l.311–338: snapshot payload nulled, outbox row `failed`; `claim()` only takes `pending` or expired `leased`, so an erased row is never sent again | VERIFIED |
| Erasure racing an in-flight send | the batch sets state `failed`, so the in-flight worker's `finish()` returns `lease_lost`; the one message already handed to the provider cannot be recalled | INFERRED |

Only real-provider proof remains. Exact controlled test needed (needs separate authority, not run): with a throwaway Resend test API key and the owner's own mailbox, enable `NOTIFICATIONS_ENABLED` on a closed staging, submit one synthetic enquiry, confirm one owner email, confirm `provider_id` is stored, then replay the same event key within 24 h and confirm the provider does not send a second message.

## Security headers (T04) — 12 December 2026

| Surface | Effective policy | Evidence |
|---|---|---|
| Public and admin HTML | Enforced hash-based CSP in a `<meta>` tag (Astro `security.csp`): `script-src 'self'` + Turnstile + per-script sha256, **no** `unsafe-inline`/`unsafe-eval` for scripts; `style-src` allows inline *attributes* only; `frame-src` and `connect-src` allow only `challenges.cloudflare.com`; `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. `_headers` adds nosniff, `Referrer-Policy: strict-origin-when-cross-origin`, a Permissions-Policy denying camera, microphone and geolocation, `frame-ancestors 'none'` and `X-Frame-Options: DENY` (a meta CSP cannot set `frame-ancestors`). | `tests/build.test.mjs` (new policy test + frame test), VERIFIED on the built files |
| Staging / preview | `X-Robots-Tag: noindex, nofollow` on `/*`; no HSTS | `build.test.mjs`, VERIFIED |
| Production build | HSTS `max-age=86400` (one day), no `includeSubDomains`, **no preload**; no noindex | `scripts/prod-preflight.mjs` line 61–66, VERIFIED when run on a production `dist` |
| `/admin/*` pages | noindex + `Cache-Control: no-store` | `build.test.mjs`, VERIFIED |
| `/media/*` | `public, max-age=31536000, immutable` (content-hashed assets only) | `_headers`, INFERRED |
| Worker JSON | `no-store` + nosniff via `out()`, `reply()`, `response()` | matrix above, VERIFIED |
| Private images (customer, owner gallery preview) | `private, no-store`, nosniff, `default-src 'none'; sandbox` | `gallery.test.ts` (preview route), source for customer images, VERIFIED / INFERRED |

Justified exceptions: inline style *attributes* are allowed (component positioning); no per-request nonce, because the site is static and the hash CSP already blocks injected script (no measured need for a dynamic nonce). The `_headers` file is applied by Cloudflare static assets, so the **served** headers are UNVERIFIED until staging is fetched with the owner's Access login (`curl -I` on `/`, `/admin/`, `/api/gallery`, a missing URL). HSTS rollout: raise `max-age` and consider `includeSubDomains` only after the live HTTPS site is confirmed; never preload without an explicit decision.
