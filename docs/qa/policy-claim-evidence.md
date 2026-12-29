# Policy claims: evidence (29 December 2026)

Checks the wording in [policy-wording-drafts.md](../policy-wording-drafts.md) against the code (main `4887821` plus the erasure fix below) and live settings. Earlier wording = the draft that this package replaced. PASS = the code or a live reading shows it. UNVERIFIED = not shown; the reason is given. Not legal advice.

| # | Claim | Actual behaviour and evidence | Result | Correction | Who |
|---|---|---|---|---|---|
| 1 | Data collected in an enquiry | Name, contact, date, size, servings, flavour, theme, comments, gallery picks, pictures (`worker/contract.ts`, `wizard.ts`). Earlier wording left out size, the order records (`quotes`, `payments`) and messages (`communications`) | FAIL (incomplete) | Added in 1B | Done |
| 2 | Picture metadata removed | The browser redraws the picture as JPEG; the Worker then strips EXIF, XMP, GPS and text again (`worker/image.ts`; `image.test.ts`) | PASS | None | |
| 2a | Pictures are received "when you send" | They upload as soon as they are added, before Send. Unsent ones are deleted by the scheduled job once 24 hours old (`uploads.ts` `orphanMs`) | FAIL | Stated in 1B | Done |
| 3 | Pictures are private | Production buckets: r2.dev off, no custom domain (live, 29 Dec). Read only through the owner area after an Access check (`inbox.ts`). Real picture test on staging 29 Dec | PASS | None | |
| 4 | Turnstile runs only when the form is used | The script loads on first focus in the form, never on page load (`wizard.ts` `ensureBot`). Cloudflare says it processes IP address, TLS fingerprint, user agent, site key and origin | PASS | Signals named in 1B | Done |
| 5 | No analytics or trackers | None in our code. The page security policy allows scripts only from this site and Turnstile, so an injected analytics script would be blocked. But Cloudflare turns Web Analytics on by default for proxied sites | PASS for our code; account setting FAIL: switched on (29 Dec, register C3) | Switch it off | Mazhar |
| 5a | Cloudflare logs | Our code logs job names only (`health.ts`). No `observability` setting in the config; Cloudflare's own default can be on, kept up to 7 days | UNVERIFIED | Check the dashboard; hosting sentence added | Mazhar |
| 5b | Network address | Stored only as a keyed hash: rate windows are purged after minutes, upload sessions once 24 hours old (`rate-limit.ts`, `uploads.ts`). Earlier wording did not say so | FAIL (omitted) | Added in 1B | Done |
| 6 | Browser storage types | sessionStorage: draft and submission id. IndexedDB: picture previews. localStorage: saved gallery picks. No cookies set by our code | PASS | None | |
| 7 | Draft not used after two hours | `enquiry-draft.ts` `IDLE_MS`; ignored when read, not wiped by a timer. Browser tests in three engines | PASS | None | |
| 8 | Preview not used after 55 minutes | `PHOTO_MS`; swept when the enquiry page opens (`thumb-retention.test.ts`) | PASS | None | |
| 9 | Saved gallery picks | localStorage, no expiry, kept until removed or browser data is cleared (`shell.ts`) | PASS | "Until you remove them" added | Done |
| 10 | Owner email contents | All submitted details, gallery picks, picture count, dashboard link, reference. Added pictures are not attached (`notification-snapshot.ts`). Only an owner notice is queued (`store.ts`). Email is off in production and staging | PASS in code; live production email untested | Gallery picks added | Live test later |
| 11 | Resend keeps copies | Resend publishes 30 days for Free, Pro and Scale, and says it processes message content | Account plan UNVERIFIED | Bracketed in 1B | Mazhar |
| 12 | Mailbox copies | The owner address is a Gmail inbox; the public address uses Cloudflare Email Routing (MX records). Erase cannot reach either. Earlier wording did not name Google | FAIL (omitted) | Google and email forwarding added; retention is decision B2 | Owner |
| 13 | Erasure is manual | Owner action with typed reference. `RETENTION_DAYS` unset | PASS | Earlier "removed straight away" changed: requests are handled by hand | Done |
| 13a | "Nothing is deleted automatically" | True for sent enquiries only; see 2a | FAIL | Limited to sent enquiries | Done |
| 13b | Notes are deleted | **Defect found and fixed:** the free-text reason for a voided payment survived Erase and the restore replay. Tests failed before the fix and pass after it. Verified on staging `26d53401` with a synthetic order (29 Dec); not in production yet | FAIL, fixed | Production with its next authorized deployment | Engineering |
| 14 | What stays after erasure | Reference, dates, amounts, status history, pickup or delivery, chosen gallery photographs, and a one-way hash of the original submission. Earlier wording said only amounts, dates and order numbers | FAIL (incomplete) | Main items listed in 1B; the hash is noted here for the reviewer | Done |
| 14a | Calendar notes | A busy-date note is free text and not linked to an enquiry, so Erase cannot clear it | Limit | Do not write customer names there | Owner |
| 15 | Confirmed orders cannot be erased | Refused until closed (`erase.ts` `order_active`); tested | PASS | None | |
| 16 | Backups are encrypted | AES-256-GCM on this PC before upload; proven by the restore drill | PASS | None | |
| 17 | Backblaze lifecycle rule | Not readable: the PC holds only the upload key and the recovery key was removed. The documents disagreed: 35 + 1 days (runbook) and 35 + 35 days (backup operations). No backup is old enough to show the result | UNVERIFIED | Bracketed in 1B | Mazhar |
| 18 | About 70 days at most | Correct only if the rule is 35 + 35. An attached picture is uploaded again every 28 days, so the time counts from its last upload before erasure | UNVERIFIED | As 17 | Mazhar |
| 18a | Database recovery history | D1 Time Travel is always on: 7 days (Free) or 30 days (Paid). Erased data stays recoverable for that time. Earlier wording did not say so | FAIL (omitted) | Added in 1B; plan bracketed | Mazhar |
| 19 | Restore replays erasures | Staging drill 29 Dec, 28 of 28 checks, 9 erasures re-applied. A production backup has not been restored | PASS on staging | None | |
| 20 | "Only Cakeopedia opens enquiries" | Two operator accounts are allowed: the owner and the website administrator. Providers store or process the data | FAIL (too absolute) | Reworded in 1B; confirm the Access list | Mazhar, owner |
| 21 | Soy, sesame and peanuts "are used" | Owner confirmed wheat, milk, egg and nuts as ingredients; peanuts, nuts or sesame elsewhere in the kitchen. Soy never confirmed | FAIL | Soy removed; ingredients and kitchen separated | Owner (B4) |
| 22 | Pickup and delivery | Same as the confirmed text in `business.ts` | PASS | None | |
| 23 | Storage advice | Owner's advice, no food-safety evidence. **The care page in the current build already says up to four weeks in the freezer** | UNVERIFIED | Reviewer question D9; page unchanged | Reviewer |

## Dashboard checks (part C)

**Expected values, results, dates and what is still open are only in the [register](../owner-confirmations.md#8-manual-verification-checks), section 8a.** This table only says where to look. Read only: change nothing without approval. Menu names were checked against provider documentation on 29 Dec where it could be read; dashboards change. Keep screenshots in the git-ignored `private/evidence/` folder.

| Item | Where |
|---|---|
| C2 Cloudflare plan | Cloudflare, Compute, Workers & Pages, Plans. Cross-check: Manage Account, Billing, Subscriptions |
| C4 Worker logs | Workers & Pages, `cakeopedia` (not `cakeopedia-staging`), Settings, Observability |
| C3 Web Analytics | Cloudflare account, Web Analytics. If `cakeopedia.com` is listed: Manage site |
| C6 Access | Zero Trust, Access controls, Applications, the production application (its audience tag ends `16e03`), Policies |
| C7 Email forwarding | Compute, Email Service, Email Routing, `cakeopedia.com`: Routing rules, then Destination addresses |
| C5 Resend plan | Resend, Settings, Billing |
| C1 Backup lifecycle | Backblaze, B2 Cloud Storage, Buckets, `cakeopedia-austin-backups`, Lifecycle Settings |

## Legal sources (checked 29 December 2026)

The Texas state sites (DSHS, statutes, Capitol, Attorney General) could not be opened from this PC today. "Search extract" means text shown by a search limited to that official site, not the page itself. A reviewer must read the current official text.

| Source | Provision | How read | Relevance | Type |
|---|---|---|---|---|
| [DSHS cottage food page](https://www.dshs.texas.gov/retail-food-establishments/permits-retail-food-establishments/texas-cottage-food-production) | Food handler course; label contents and private-residence statement; refrigerated (TCS) foods need registration, date and safe-handling text; online sales need label information posted before payment and delivery by the operator, an employee or a household member; $150,000 income limit | Opened directly 27 Nov 2026 (see [compliance](../compliance-texas-cottage-food.md)); search extract 29 Dec agrees on registration, online sales and TCS labels | Core food rules | Confirmed requirement for a cottage food operation |
| [SB 541, enrolled](https://capitol.texas.gov/tlodocs/89R/billtext/html/SB00541F.htm) | Health and Safety Code ch. 437: label name, address or registration number, private-residence statement; TCS registration; posting on the website is now the only pre-payment method for internet sales | Search extract | Same; DSHS applies it from 1 Sept 2025 | Confirmed, wording to be read by the reviewer |
| Health and Safety Code [437.0195](https://texas.public.law/statutes/tex._health_and_safety_code_section_437.0195) | The operator "must have successfully completed" an accredited food handler program | Unofficial copy dated 26 May 2025 | Training of the operator (status is kept out of this public repository) | Confirmed; effect is a reviewer question |
| Health and Safety Code [437.0194](https://texas.public.law/statutes/tex._health_and_safety_code_section_437.0194) | Applies when food is sold "through the Internet", "before the operator accepts payment" | Unofficial copy from before SB 541 | Whether an enquiry followed by Zelle counts is not stated. **No exemption is assumed** | Depends on circumstances |
| TCS classification | DSHS's older FAQ named cream, custard and cream-cheese cakes; the definition changed later | Search extract | Rasmalai, lemon curd, ganache, buttercream; the owner's "keep refrigerated" advice | Depends on product |
| [Texas Attorney General, privacy act](https://www.texasattorneygeneral.gov/consumer-protection/file-consumer-complaint/consumer-privacy-rights/texas-data-privacy-and-security-act) and Business and Commerce Code [541.002](https://texas.public.law/statutes/tex._bus._and_com._code_section_541.002), 541.051, 541.052, 541.102 | Small businesses (federal SBA definition) generally exempt, except for selling sensitive data. Otherwise: deletion right, 45-day response, notice contents | Search extract; unofficial copy of the statute | Decides whether a response time must be promised | Depends on business size |
| Business and Commerce Code [521.052, 521.053](https://texas.public.law/statutes/tex._bus._and_com._code_section_521.053) | Protect and destroy sensitive personal information; breach notice within 60 days, and to the Attorney General within 30 days if 250 or more Texans | Unofficial copy | Covers items such as ID, account and health details; the form asks for none, but comments are free text | Depends on data held |
| Business and Commerce Code [17.46](https://texas.public.law/statutes/tex._bus._and_com._code_section_17.46) | No false claims about ingredients, approval or certification; no withholding known facts to win a sale | Unofficial copy; rest of the chapter not read | Kosher and alcohol-free claims, refund terms, allergens | Confirmed duty; application is a reviewer question |
| [FDA food allergies](https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies) | Nine major allergens: milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soybeans, sesame. Advisory statements are voluntary and must be truthful | Opened | Allergen wording | Whether federal labelling reaches this business is a reviewer question |
| [FTC consumer privacy](https://www.ftc.gov/business-guidance/privacy-security/consumer-privacy) | Keep the promises made in a privacy policy | Opened | Why every claim is checked above | Confirmed |
| [FTC COPPA FAQ](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) | General-audience sites are covered only with actual knowledge of a child under 13; no duty to ask age | Opened | Children statement | Depends on circumstances |

Provider pages opened: [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/), [Web Analytics](https://developers.cloudflare.com/web-analytics/get-started/), [Turnstile privacy](https://www.cloudflare.com/turnstile-privacy-policy/), [Resend pricing](https://resend.com/pricing), [Resend DPA](https://resend.com/legal/dpa), [Backblaze lifecycle rules](https://www.backblaze.com/docs/cloud-storage-lifecycle-rules).
