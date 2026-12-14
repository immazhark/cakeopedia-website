# REL-01 rebuild reliability (T07) — 13 December 2026, main `c61b9e6`

Read-only analysis. No repository connected, no build service activated, no credential created.

## Verified facts
- **Hook call (VERIFIED, `worker/live.ts:53`):** `POST` to the secret `CATALOGUE_REBUILD_HOOK` URL, no body, 5 s timeout, `redirect: 'manual'`, success = HTTP 2xx. Absent secret: publishing works and reports `not_configured`. Failure reports `failed` and the owner can retry; the published snapshot is already saved.
- **Cloudflare Workers Builds deploy hooks exist and match that call** ([docs](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/), [changelog 2026-04-01](https://developers.cloudflare.com/changelog/post/2026-04-01-deploy-hooks/)): unique URL per branch, `POST`, no Authorization header (the ID in the URL is the credential, so keep it a secret), limits 10 builds/min per Worker and 100/min per account. A repeat fire before the earlier build starts returns the existing build (`already_exists`), so duplicate publish events collapse; a fire after the build has started queues another. Read from official pages through search results this session; not exercised against a real account.
- **Hook acceptance is not deployment.** A 2xx means the build was queued. The owner message must not say the photo is live until the build completes; completion is visible only in the Cloudflare build log or API (the Worker does not poll it).
- **Build pulls (VERIFIED by code, mock source only):** `prebuild` runs `scripts/pull-catalogue.mjs` then `scripts/pull-gallery.mjs`; any pull failure fails the build, and a failed Workers Build leaves the previous deployment live.

## Blocker found: approved media is not in Git (VERIFIED)
`public/media/` is git-ignored (`.gitignore:57`); the 231 processed images are generated locally from originals that are kept out of Git on purpose. `npm run build` itself does not require them (CI builds without photos and passes; the strict gate is the separate `check:media` / `prod-preflight`). A Workers Build from the repository would therefore succeed and **deploy a site whose images are missing, replacing the good one**. Do not connect a repository build until one of these is true:
1. the remote build runs `check:media` (or an equivalent non-skippable gate) and fails when any of the 231 references is absent; and
2. the approved derivatives are available to that build without publishing private originals or customer uploads (for example the owner-approved web derivatives only, from a private store the build can read, or a committed derivatives folder the owner explicitly approves).

**F01 update (15 Dec 2026, branch `claude/f01-media-gate`):** condition 1 is now in code. `npm run build` runs a `postbuild` gate (`scripts/check-media.mjs --postbuild`) that derives the exact approved set from `src/data/media-manifest.json` and `src/data/gallery-approved.json` (222 legacy derivatives today, no fixed count). The build fails on any missing, empty, undecodable or unapproved `/media/` file. Only CI's `SKIP_IMAGE_CHECK=1` skips the postbuild gate; `check:release` ignores that flag. Local proof: full-media build exit 0 (233 files, 0 problems); same build without media exit 1 (222 MISSING). Never set `SKIP_IMAGE_CHECK` in a deploying build environment. Condition 2 (media available to a remote build) is still open, so the hook stays unset.

Until then the safe path is the **operator-controlled local build** (current practice: strict clean build on the Windows checkout, then deploy), with the hook left unset.

## Options compared
| Option | Media available | Free limits | Verdict |
|---|---|---|---|
| Cloudflare Workers Builds + deploy hook | No, until the blocker above is solved | Within hook limits; build minutes not checked against the actual plan (UNVERIFIED) | Preferred once media and a strict gate exist |
| GitHub Actions `repository_dispatch` | Same gap | Free minutes, but needs a stored token with write access | No advantage; adds a credential |
| Operator local build | Yes (231/231) | None | Works today; manual after each publish |

## Operator plan for later (needs the owner's separate go-ahead)
- **Inputs:** `CATALOGUE_URL` and `GALLERY_URL` set to the live Worker's public `/api/catalogue` and `/api/gallery` (anonymous reads; staging is behind Access and would also need a service token), plus the approved media.
- **Build command:** `npm run build && npm run check:media`; deploy only on success.
- **Secrets by name:** `CATALOGUE_REBUILD_HOOK` (Worker secret via `wrangler secret put`). Build variables hold only the two public URLs.
- **Trigger:** owner publish or remove calls the hook. **Rollback:** redeploy the previous version from the Cloudflare dashboard; a failed build changes nothing.
- **Test before trusting:** publish a synthetic photo, confirm `rebuild: ok`, confirm the build completes and the photo appears, then remove it and confirm it leaves the generated output.

## Not measured
Build duration and derivative generation at 300 photos (theoretical 2,700 derivatives), concurrent publish ordering and immutable-cache behaviour were not benchmarked; no synthetic media run was made, and no incremental cache is justified without one. These stay open.
