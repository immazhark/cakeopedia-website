# Decision and verification register (canonical)

The one place that records what the owner has decided, what she has seen and approved, which manual checks are done (section 8), and what is genuinely still open (section 9). Read this before asking the owner anything. Do not create another register; update this one. Code is the source of truth for facts and prices: `src/data/business.ts`, `pricing.ts`, `catalogue.ts`, `serving.ts`, `faq.ts`.

Later confirmed decisions supersede earlier provisional ones. A missing answer in the frozen design handover (`OWNER-CONFIRMATIONS.md` there) was written from incomplete context and does NOT mean the owner never answered. Do not send the old questionnaire.

Status values: CONFIRMED (decided, do not ask), PARTIAL (decided in principle, a named detail open), AWAITING FINAL ACCEPTANCE (she approves it by reviewing the finished site), UNANSWERED.
Source tags: `repo` = recorded in this repository; `relayed 2026-11-29` = restated by the sponsor on 2026-11-29 from a cross-check of earlier owner conversations (26-27 Nov 2026) that is not itself in the repo; she can verify it at final acceptance.

## 1. Identity and brand
| Item | Decision | Status | Source |
|---|---|---|---|
| Name, tagline | Cakeopedia Austin; "Custom baked goods". No halal tagline. | CONFIRMED | repo (shared-context s.3), 26 Nov |
| Contact | Public email contact@cakeopedia.com; Instagram @cakeopedia.austin (existing order channel); business mailbox is private operations. | CONFIRMED | repo, relayed 2026-11-29 |
| Service area | North Austin, Texas. Private home address never published. | CONFIRMED | repo |
| Brand palette | Sage #91AE8F, Butter Orange #FFB64F, Vanilla Cream #FFF9F0, Warm Beige #F3E5D5, Chocolate Brown #665447, White #FFFFFF. | CONFIRMED | repo, Library palette |
| Derived Couture Atelier colours | Forest #0E1711, atelier #16241A, champagne #E9B764 derived from the palette. | CONFIRMED ("Yes approved" after viewing staging on her phone) | owner, 16 Dec 2026 |
| Logo | Chef-hat script logo, "Custom baked goods", supplied by the owner and in use (footer, structured data, favicon). | CONFIRMED ("Yes approved" after viewing staging on her phone) | sponsor 2026-11-29; owner, 16 Dec 2026 |
| Owner portrait | No personal photograph; do not ask again unless she chooses to change this. | CONFIRMED | repo (owner-acceptance s.2) |
| Founder story | Hyderabad homemade treats, lockdown recipe experiments, cakes for friends and college celebrations, orders, continuing in Austin. Text only. | AWAITING FINAL ACCEPTANCE (wording approval only) | repo (owner-brief); live on home and /story/ |
| Portfolio titles | Photographed cakes carry accurate descriptive working titles (for example "Blush roses", "Fruit and figs"). Specific names are optional: she may supply them. These are portfolio titles, distinct from the actual product and flavour names in the menu. | CONFIRMED (optional names) | sponsor 2026-11-29 |

## 2. Ordering and fulfilment (enquiry-led: no checkout, no automatic booking or payment)
| Item | Decision (wording is qualified, never a guarantee) | Status | Source |
|---|---|---|---|
| Reply time | Generally the same or next weekday. | CONFIRMED | repo ("same or next day"), relayed 2026-11-29 ("weekday") |
| Lead time | About two weeks' notice recommended; short-notice requests subject to availability. | CONFIRMED | repo |
| Pickup | SUPERSEDED 2 Dec 2026 by section 3a (Tech Ridge area, 11 AM–4 PM, 30-minute window). Exact pickup address stays private. | CONFIRMED | owner, 2 Dec 2026 |
| Delivery | Approved wording (section 3b, 9 Dec 2026). No ZIP codes or charges are published: delivery is decided per request and availability when the owner replies to the enquiry, and a published list would make delivery look like the default. | CONFIRMED (wording and no published boundaries or charges, sponsor relaying owner, 9 Dec 2026) | owner, 9 Dec 2026 |
| Payment | Zelle, verified manually by the owner. No payment identifier is ever published. | CONFIRMED | repo |
| Deposit | 50% advance confirms the order; remaining 50% due at least 48 hours before pickup or delivery. | CONFIRMED | repo, 26 Nov |
| Rescheduling | At least seven days ahead, subject to approval. | CONFIRMED (final wording pending) | relayed 2026-11-29 |
| Cancellation | If Cakeopedia cancels: full refund. If the customer cancels: no refund. No changes after confirmation (including small decoration changes, 9 Dec). Refund method: Zelle, within a day or two (16 Dec). | PARTIAL: rules and refund method CONFIRMED; public wording and legal review pending, so not published | repo, 26 Nov; owner, 9 and 16 Dec 2026 |
| Inspiration pictures | Up to three, from any source; optional comments. | CONFIRMED | repo |

## 3. Menu and pricing (do not ask again; she only flags changes at final acceptance)
| Item | Decision | Status | Source |
|---|---|---|---|
| Custom four-layer round cakes | 6" $135, 7" $145, 8" $170, 9" $210, 10" $250 (starting prices). | CONFIRMED | repo pricing.ts |
| Rasmalai surcharge | SUPERSEDED 29 Nov 2026: no Rasmalai amount is shown or estimated publicly (old +$15/+$20/+$30/+$35/+$35 retired from code, menu, FAQ and owner price editor; legacy catalogue snapshots still load, the key is dropped). Rasmalai stays an available flavour; Rasmalai is listed last in the flavours with the note "Extra charges for Rasmalai cake." (30 Nov 2026) Price is in the owner's personal quotation. Existing quotes and orders are untouched. | CONFIRMED | owner, 29 Nov 2026 |
| Inspiration categories | Exactly three: Floral, Custom Theme Cakes, Vintage Cakes (/collections/floral/, /custom-theme/, /vintage/). Old celebration and minis map to custom-theme with 301s via _redirects. | CONFIRMED | owner, 29 Nov 2026 |
| Enquiry form | One simple form, no cake picker or creation reference: date, serving size, flavour (approved list + "Not sure yet"), theme (text), up to 3 optional pictures, comments, name, contact, privacy acknowledgement. Supersedes the four-step wizard, design picks, occasion, size, add-ons, budget and pickup fields. | CONFIRMED | owner, 29 Nov 2026 |
| Owner enquiry email | The owner outbox email (to OWNER_EMAIL, via Resend) now carries the submitted details, a picture count and a link to /admin/#enquiry=<id>. Pictures are never attached or public. Still no automatic customer email. | CONFIRMED | owner, 29 Nov 2026 |
| Post-freeze change set 30 Nov 2026 (owner feedback, ten screenshots, two amendments) | (1) Navigation: "How it works" is now "How to place an order"; "Menu" is now "Menu and Pricing" (URL /menu/ unchanged); the Studio page, section and nav/tab entry are removed (/studio/ 301s home; owner clips stay in public/atelier/video untouched); mobile tabs are Home, Collections, Enquiry, Saved. The brand is a home-based bakery, not a studio. (2) Step 1 is "Tell us your requirements". (3) Menu opens directly on flavours (Rasmalai last, "Extra charges for Rasmalai cake."), then "Starting prices by size and servings" ($135/20, $145/25, $170/32, $210/38, $250/45), add-ons ($15 flowers, $20 fondant accents 3–4, $20 acrylic topper "Subject to size and availability."), the quotation note linking to the size guide, then Celebration cakes, Cupcakes, Brownies. The IN SHORT card, "Choose a flavour…" paragraph and seasonal disclaimer card are removed. Brownies: price card, decorative figures and the slab/topping explanatory paragraphs removed from public copy; the $10 single topping charge stays in the canonical data. (4) Size guide is "Serving size guide" with no IN SHORT card; tier art is round cylinders (5.5 in tiers, four layer lines inside each; custom cakes only). (5) Cake care page is "Cake care instructions" with no IN SHORT/intro; starts at Carrying. (6) Home hero is "A cake for every occasion." (7) Primary CTA is "Start an enquiry". (8) Mobile type scale reduced via tokens; desktop unchanged. FAQ keeps its IN SHORT (not rejected). | CONFIRMED | owner, 30 Nov 2026 |
| Tiered cakes | SUPERSEDED 9 Dec 2026 by section 3b: 8+6 $250, 7+5 $220, Mini 6+4 $180, three-tier from $350. | CONFIRMED | owner, 9 Dec 2026 |
| Celebration Cake | $75, 6", two layers, 8-10 servings, round or heart, six flavours, no fondant. | CONFIRMED | repo |
| Cupcakes | $80 per dozen, minimum one dozen, one flavour per dozen, no topping or filling surcharge. | CONFIRMED | repo (27 Nov) |
| Brownies | Box of nine $35; Fudge Delight Slab $40; topping upgrade +$10 per box or slab (Nutella, Lotus Biscoff, ganache). | CONFIRMED | repo |
| Add-ons (custom cakes) | Artificial flowers $15; fondant accents $20; acrylic topper $20 (size and availability). | CONFIRMED | repo |
| Flavours | 12 custom-cake and six Celebration Cake flavours with descriptions, in business.ts. | CONFIRMED | repo |
| Menu currency | Menus date from Jun-Aug 2024; she flags any change while reviewing /menu/. | AWAITING FINAL ACCEPTANCE | repo |
| Rasmalai on vanilla cupcakes | The owner declined removing Rasmalai as a filling (9 Dec 2026). It stays a filling option. | CONFIRMED | owner, 9 Dec 2026 |
| Narrow cupcake points | (a) Caramel and chocolate ganache are two separate fillings. (b) Each dozen may be a different flavour; one flavour within a dozen. | CONFIRMED | owner, 9 Dec 2026 |

### 3a. Owner amendments of 2 Dec 2026 (supersede conflicting earlier rows above)
| Item | Decision | Status | Source |
|---|---|---|---|
| Specialty Flavours | A separate "Specialty Flavours" section in Menu and Pricing and an optgroup in the enquiry selector: exactly **Rasmalai +$15** and **Lemon Blueberry +$15**, "on the applicable cake price". Note: "Specialty flavours are available for an additional $15 on the applicable cake price." They are not repeated in the regular list. All other flavours and prices unchanged. This supersedes the 29 Nov "no Rasmalai amount" row and the "Extra charges for Rasmalai cake." note (both retired). Not decided, so left to the personal quotation: whether the charge applies per tier, per batch or to other products. Single source: `src/data/pricing.ts` (`SPECIALTY_FLAVOUR_CENTS`, `specialtySurchargeCents`); the Worker never accepts a client amount. | CONFIRMED | owner, 2 Dec 2026 |
| Pickup | Tech Ridge area in North Austin; hours 11 AM–4 PM; a 30-minute pickup window; "If you are running late, please let us know." Shown on the enquiry form, FAQ and How to place an order (`fulfilment.pickup`). Supersedes "usually weekends, generally 10 AM to 5 PM". No address, pickup days, late fee, cancellation penalty or booking system. | CONFIRMED | owner, 2 Dec 2026 |
| Individual cakes | No individual cake pages, names, descriptions, category labels per photo or detail dialogs. Galleries are photographs only; a simple image viewer is kept. Old `/creations/<slug>/` URLs 301 to their category; `/creations/` to `/collections/`. Internal ids, alt text and media are kept. | CONFIRMED | owner, 2 Dec 2026 |
| Home inspiration | Heading "Find your inspiration." with three compact side-by-side cards: Floral Cakes, Custom Theme Cakes, Vintage Cakes. | CONFIRMED | owner, 2 Dec 2026 |
| Use as inspiration | Customers pick gallery photographs on the site instead of screenshots. Up to three pictures in total (implementation default: the limit is combined across website-selected and uploaded pictures unless the owner says otherwise). Sent as validated internal ids, never URLs or image copies; the owner's email and dashboard show which photographs were chosen. Personal uploads stay. | CONFIRMED (combined limit is a default) | owner, 2 Dec 2026 |
| Next photographs | The owner will send more photographs within days; galleries and media pipeline are built to absorb them. | OPEN (waiting on assets) | owner, 2 Dec 2026 |

### 3b. Owner decisions of 9 Dec 2026 (supersede conflicting earlier rows)
| Item | Decision | Status | Source |
|---|---|---|---|
| Design and gallery media | The owner accepts the current look, colours and UI (frozen Couture Atelier). Keeps the Mini cakes photo/clip with lettering, the red-floral tiered cake with flags and the fruit cake with "Hajj Mubarak". Visual and media approval only: not launch approval and not legal-compliance certification. | CONFIRMED | owner, 9 Dec 2026 |
| Tiered prices | 8-inch + 6-inch $250; 7-inch + 5-inch $220; Mini 6-inch + 4-inch $180; three-tier cake "From $350" (no three-tier size combination or serving count implied). Other prices unchanged. Source: `TIERED_CENTS` in `src/data/pricing.ts`; owner-editable as `tieredCents` in the catalogue. | CONFIRMED | owner, 9 Dec 2026 |
| Cupcakes | Rasmalai stays a filling; caramel and chocolate ganache separate; one flavour per dozen, different dozens may differ; no new cupcake surcharge (the cake specialty surcharge stays as is). | CONFIRMED | owner, 9 Dec 2026 |
| Delivery | FAQ "Do you deliver?": "Delivery is available for an extra charge. It depends on your location and is generally on weekends. We serve North Austin and confirm whether we can reach you when we quote." Pickup unchanged (Tech Ridge, North Austin; 11 AM–4 PM; 30-minute window). Resolves the earlier pickup-only question. No rates, postcodes, radius or guarantee. | CONFIRMED | owner, 9 Dec 2026 |
| Changes, cancellation, late pickup | No order changes after confirmation, including small decoration changes. Customer cancels: no refund. Cakeopedia cancels: full refund, issued within 1–2 days (owner statement; method not supplied, no "business days", no bank-credit promise). Keep "Please let us know if you're running late." No late fee, no-show penalty or collection deadline. The extra "free withdrawal before confirmation" statement is omitted (not an enquiry charge). Public wording stays behind the policy draft gate (`docs/policy-wording-drafts.md`). | CONFIRMED (rules); wording gated | owner, 9 Dec 2026 |
| Allergens | Ingredients: milk, eggs, wheat, nuts. Kitchen cross-contact: yes, peanuts, nuts or sesame elsewhere in the kitchen (recorded separately). No nut varieties, no per-product matrix, no allergen-free claim. | CONFIRMED (16 Dec: no per-product matrix; section 4) | owner, 9 and 16 Dec 2026 |
| Cake storage (cakes only) | Keep cakes refrigerated; airtight container in the refrigerator up to one week; freezer up to four weeks. Not a food-safety assessment. Cupcakes, brownies, fillings and frostings unconfirmed. Not published until the review gate clears. | CONFIRMED (cakes); publication gated | owner, 9 Dec 2026 |
| Tracking | Tracking and advertising stay off. No analytics, ad pixels or marketing subscriptions. | CONFIRMED | owner, 9 Dec 2026 |
| Gallery instruction | Exact text: "Choose up to 3 photographs to use as inspiration, or upload your own images in the enquiry form." Combined limit of three images across gallery picks and uploads stays. | CONFIRMED | owner, 9 Dec 2026 |
| Owner administration | The owner wants to change prices, add pictures and update the menu after launch. See `docs/handoff.md` for what already works and what is missing. | CONFIRMED (need) | owner, 9 Dec 2026 |
| Owner feedback batch (9 Dec, second message) | Enquiry draft must survive visits to the galleries (fixed); quote editor label "Customization needed" and no "Preparation notes" (done, data kept); daily confirmed-order count on the calendar (done; confirmed status only); cake size and serving choices including two-tier, with "Not sure — please advise" (done, from `serving.ts`); compact owner area (done). | CONFIRMED | owner, 9 Dec 2026 |
| Launch hold | Commercial activation remains on hold pending owner-confirmed legal and operational readiness. Launch is at least 10 days away (a planning minimum, not a date). No automatic activation. | HOLD | owner, 9 Dec 2026 |

Still open: see section 9.

## 4. Ingredients and dietary
| Item | Decision | Status | Source |
|---|---|---|---|
| Ingredient statements | Kosher-certified ingredients/products; alcohol-free ingredients. Always shown with their scope: ingredients only, not a certification of the finished cakes or the kitchen. | CONFIRMED | repo |
| Special diets | No special dietary requests accepted; eggless, vegan and gluten-free cakes not offered. | CONFIRMED | repo |
| Not claimed | Kosher or halal certification of kitchen, business or cakes; allergen-safe; healthy; preservative-free. | CONFIRMED | repo |
| Allergens, cross-contact, storage, refrigeration | Ingredient and cross-contact answers and cake storage: see section 3b. 16 Dec: products "contain common allergens like wheat, milk, egg, nuts"; no dairy-free, gluten-free or allergy-free options; no per-product or nut-free/sesame-free claims (none needed, none made; no per-product matrix will be published). Non-cake storage and hot-weather advice are given to the customer at pickup and are not published on the site. | CONFIRMED (publication still behind legal review) | repo; owner, 9 and 16 Dec 2026 |

## 5. Legal, compliance, media, launch
| Item | Decision | Status | Source |
|---|---|---|---|
| Texas cottage food | Home-based business. Whether any item is time/temperature-controlled (cream, custard, Rasmalai), the training requirement and label details are open; see compliance-texas-cottage-food.md. The owner's own paperwork status is private and is not recorded in this repository (B5). | PARTIAL (private confirmation; legal review) | repo; sponsor 2026-11-29; owner, 16 Dec 2026 |
| Privacy, retention, backups wording | Draft in the review package, policy-wording-drafts.md (29 Dec 2026); nothing legal is published until approved. | AWAITING FINAL ACCEPTANCE | repo |
| Photographs and clips | All shown photographs, clips and the logo are owner-supplied and cleared. Excluded and staying out: bow/Samaa, Lego, Huda items. Lettering on the Mini cakes photo/clip, the flags on the tiered red-floral photo and "Hajj Mubarak" on the fruit cake: owner kept all three on 9 Dec 2026. | CONFIRMED (media approval only) | sponsor 2026-11-29 (cleared); frozen handover (lettering notes) |
| Staging visual review on mobile | Sponsor reviewed protected closed staging version `a4336d7f` (main `ab57aa2`, incl. 44px hero indicators below 360px) on a phone after the 26/26 closed smoke: "all looks good to me on mobile as well". Covers the closed site's look and navigation only, not screen reader, the open enquiry/upload flow, the lettering/flags item above or policy wording. Owner (item 1 in s.6) still gives final visual acceptance unless the sponsor states it covers her. | ACCEPTED (sponsor, scoped) | sponsor in chat, 2026-12-08 |
| Commercial launch | Separate authorisations, each given on its own: production setup, DNS cutover, first backup and drill, opening public enquiries, search consoles. The commercial launch restriction stands. | UNANSWERED (owner) | repo (owner-acceptance s.4) |

## 6. What the owner was asked (history; the current list is section 9)
1. ~~Visual acceptance of the finished site, derived colours and logo~~ Closed 16 Dec 2026: "Yes approved".
2. ~~Delivery boundaries and fees~~ Closed 9 Dec 2026: decided per enquiry, never published.
3. ~~Allergens, cross-contact, storage~~ Closed 16 Dec 2026. Texas cottage-food: she wants the website to start now; legal review to confirm (see 16 Dec notes).
4. ~~Confirmation of the lettering/flags~~ Closed 9 Dec 2026: all three kept.
5. ~~The two cupcake points and the tiered prices~~ Closed 9 Dec 2026. Approval of privacy and cancellation wording is open: section 9. Menu and founder-story wording: she flags changes at final acceptance; do not ask separately.

## 7. Superseded records (kept for history; do not use their pending lists)
`owner-questionnaire.md` (now a pointer), the pending lists in `content-status.md`, `shared-context-and-decisions.md` s.11, `owner-brief.md` and `business.ts` `pending`, and the frozen handover `OWNER-CONFIRMATIONS.md`.

## 8. Manual verification checks
The one place for the result of every check a person did or must do. Reconciled 29 Dec 2026 against the handoff, checklists, audits and screenshots.

**Rules**
- Read this section before writing any list of manual actions, for Mazhar, the owner or another assistant. List only what section 9 shows as open.
- Do not ask for a PASS to be repeated unless its "Check again when" condition is met, evidence conflicts, or a release step requires it. Say which one before asking.
- Results: PASS, FAIL, UNCLEAR (evidence is partial or conflicts), NOT CHECKED. Reported = a person told us; seen = a screenshot or tool output was read.
- `private/evidence/` is git-ignored. Never put credentials, private email addresses or account IDs here.
- Recording a check authorizes nothing. Every production, domain, enquiry, notification and indexing hold stays in force.

### 8a. Provider settings: all seven PASS (29 Dec 2026)
Where to find each setting: [dashboard steps](qa/policy-claim-evidence.md#dashboard-checks-part-c). Only C3 was changed; the rest was read only.

| ID | Platform, environment | Expected | Actual | Result | Date and evidence | Approval and changes | Check again when |
|---|---|---|---|---|---|---|---|
| C1 | Backblaze, bucket `cakeopedia-austin-backups` (production and staging backups) | One rule: `backups/`, hide after 35 days, delete 35 days after hiding | As expected, about 70 days in total. Private bucket, encryption on. The older "35 + 1" record is obsolete | PASS | 29 Dec, reported by Mazhar from the dashboard | No change | The rule or the notice period changes |
| C2 | Cloudflare Workers plan, whole account | No fixed value. Free = 7 days of database recovery, Workers Paid = 30 | Workers Free, $0 a month: 7 days | PASS | 29 Dec, reported by Mazhar from the dashboard | No change; no upgrade required by these checks | The plan changes |
| C3 | Cloudflare Web Analytics, `cakeopedia.com` (live domain) | Not listed, or Disable (owner decision, 3b Tracking) | Disable, still set after a refresh | PASS | 29 Dec, reported by Mazhar from the dashboard. Earlier FAIL the same day ("Enable, excluding visitor data in the EU"), seen: `private/evidence/C3-2026-12-29-setting.png` | Changed to Disable by Mazhar, 29 Dec | After the domain is attached, because Cloudflare can switch it on by default. Claude can check the live page for the script first |
| C4 | Cloudflare Worker `cakeopedia`, production | Logs off. On is acceptable if recorded (kept up to 7 days) | Logs, traces and issues off; no exports | PASS | 29 Dec, reported by Mazhar from the dashboard | No change | After the production deployment, because a deployment can reset it |
| C5 | Resend plan | Free, Pro or Scale (30 days of email records) | Free, $0 a month, 3,000 emails a month: 30 days | PASS | 29 Dec, reported by Mazhar from the dashboard | No change | The plan changes |
| C6 | Cloudflare Access policies, production and staging | Each: one Allow rule with exactly the two operator addresses; no Everyone, domain or Bypass rule | Both use the same shared Allow policy with exactly two addresses, both correct; no other policy | PASS | 29 Dec, reported by Mazhar from the dashboard | No change. A change to this policy affects both sites | An operator or the policy changes |
| C7 | Cloudflare Email Routing, `cakeopedia.com` | `contact@cakeopedia.com` goes only to the business Gmail inbox, Verified; catch-all off or drop | Routing on; one active rule to the correct, verified inbox; catch-all disabled (Drop) | PASS | 29 Dec, reported by Mazhar from the dashboard | No change | Routing or mail DNS changes |

### 8b. Credentials and recovery
| ID | Platform, environment | Expected | Actual | Result | Date and evidence | Approval and changes | Check again when |
|---|---|---|---|---|---|---|---|
| K1 | Production Worker, `RATE_SECRET` | Present by name | Present | PASS | 30 Nov; 29 Dec, `handoff.md` | Set at the closed setup | Before the production deployment (version check, no new import) |
| K2 | Production Turnstile | Secret accepted by Cloudflare and stored undeployed; site key set | As expected | PASS | 29 Dec, `handoff.md` | Imported by the operator | Key rotated. That both keys belong to one widget is proven only by a real production enquiry |
| K3 | Production Resend key | Send-only, limited to `cakeopedia.com` | As expected | PASS | 29 Dec, reported from the dashboard; #148 | Imported by the operator; no change needed | Key rotated or its permissions changed |
| K4 | Backblaze upload and recovery keys | Upload key cannot read or delete; recovery key cannot write; recovery key not left on the PC | As expected; recovery key removed after the drill | PASS | 27 Nov (12 checks), 29 Dec, `operations-runbook.md` | Created by the operator | Key rotated |
| K5 | Backup passphrase and Bitwarden copies | Stored on the PC and in Bitwarden | Stored | PASS | 27 Nov, `backup-readiness.md`; Bitwarden reported, `launch-checklist.md` | Set by the operator | PC replaced or passphrase changed |
| K6 | Restore from Backblaze, staging | Backup restores; erasures replayed | 28 of 28 | PASS | 29 Dec, `handoff.md` | Test data removed | Backup format or schema changes; quarterly. A production backup has not been restored |
| K7 | Scheduled production backup, this PC | Runs daily unattended | Ran 27 and 28 Dec, 0 missed | PASS | 28 Dec, `backup-operations.md` | Registered 25 Dec | Monthly status command |

### 8c. Staging and people tests
| ID | Platform, environment | Expected | Actual | Result | Date and evidence | Approval and changes | Check again when |
|---|---|---|---|---|---|---|---|
| S1 | Staging `26d53401` (code `8e0fda3`), closed | Access on; enquiries, uploads, email and indexing off | As expected: smoke 27 of 27; no route open without a login | PASS | 29 Dec, `handoff.md` | Deployment authorized 29 Dec, replacing `c7afbe6b` | Any new staging deployment |
| S2 | Staging, open enquiry test (code `ff7e41d`) | A person can send an enquiry with a photo; owner steps and erasure work | 17 of 17; staging closed again | PASS | 29 Dec, `handoff.md`; seen: `private/evidence/S2-2026-12-29-received.png` | Opening authorized for that test only | Enquiry, upload, Turnstile or order code changes |
| S3 | Staging, owner alert email | Arrives; SPF, DKIM and DMARC pass | Passed for the older, shorter email. The current full-detail email has not been sent live | UNCLEAR | Before 30 Nov, `owner-acceptance.md` s.5, `launch-checklist.md` | Email is off | Required before notifications are switched on (needs B2 and its own authorization) |
| S4 | Photo upload CPU time on Workers Free (limit 10 ms a request; occasional overruns tolerated) | Photo uploads stay within the limit | On this PC only, image check alone, at the 2048 px the form sends: ordinary photo about 2.4 ms; artificial worst case about 15 ms. Not measured on Cloudflare | UNCLEAR | 29 Dec, local measurement; [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/) | None | Measure on staging in the same authorized open session as T3, with a large detailed photo; needed before public enquiries |
| T1 | iPhone 14, iOS 27.0.1, Safari; staging `c7afbe6b`, closed | 10 checks pass | 10 of 10 | PASS | 29 Dec, reported; `qa/accessibility-audit.md` | Accepted by Mazhar | Phone layout, navigation or gallery changes. The later footer fix does not qualify |
| T2 | Windows Narrator with Edge; staging `26d53401`, closed | Public pages usable by ear | "All is working", both parts. Windows and Edge versions were read from the project PC and assumed | PASS | 29 Dec, reported; `qa/accessibility-audit.md` | Accepted by Mazhar | Navigation, gallery, viewer or page structure changes |
| T4 | VoiceOver on iPhone | No release step requires it; the screen-reader gate for the closed site is met by T2 | Not tested. The draft exception was withdrawn on 29 Dec because T2 passed, so no exception is in force or needed | NOT CHECKED | None | None | Optional; can be the reader used for T3 |
| T3 | Screen reader on the **open** enquiry form | Labels, errors, photo controls and confirmation are announced | Cannot be tested while the form is closed | NOT CHECKED | None | Needs its own authorization to open staging | Required before public enquiries |

### 8d. Production
| ID | Platform, environment | Expected | Actual | Result | Date and evidence | Approval and changes | Check again when |
|---|---|---|---|---|---|---|---|
| P1 | Production Worker | Closed, no web address | `ddc46354` at 100%; workers.dev 404 | PASS | 29 Dec, `handoff.md` | Production deployment not authorized | Immediately before and after an authorized deployment |
| P2 | Production Access, live | Without a login: redirect; forged login: 401; other person: 403 | Cannot be tested without a web address | NOT CHECKED | None | Domain not authorized | Required after the domain is attached |

## 9. Open now
The only list to share. Update it whenever section 8 or a decision changes. **No dashboard check is open.**

### Blocks the portfolio site (enquiries closed)
| Item | Who | State, 29 Dec 2026 |
|---|---|---|
| B1 portfolio first; B7 notice date | Owner | WAITING |
| Wording 1A (short privacy notice) | Owner and reviewer | WAITING |
| Qualified reviewer | Owner: contacts Texas DSHS and arranges suitable review from Austin. DSHS guidance is not by itself approval of legal or privacy wording | NOT FOUND YET |
| D1, D2, D8, D9 | Reviewer | WAITING |
| Production deployment, then domain (this publishes the site), each with its own authorization | Mazhar | NOT AUTHORIZED |

### Also blocks public enquiries
| Item | Who | State, 29 Dec 2026 |
|---|---|---|
| B2 enquiry emails, B3 who can see enquiries, B4 packet allergens, B6 labels | Owner | WAITING. For B3, Mazhar has confirmed both sign-in identities (C6) |
| B5 state requirements | Owner, privately | WAITING. Status is never recorded here |
| Wordings 1B, 2, 3 | Owner and reviewer | WAITING |
| D3 to D7, D10 | Reviewer | WAITING |
| T3 open form with a screen reader; P2 Access on the live site | Mazhar, with authorization | NOT CHECKED |
| S4 photo upload CPU time on the Free plan | Claude, in the T3 session | UNCLEAR |
| Opening enquiries | Owner | NOT AUTHORIZED |

Before email notifications: B2, S3 (live test of the current email) and a separate authorization. Storage advice (wording 4): WAITING, and not published until D3 and D9 are answered.

**To pass on:** the corrected D2. Owner: package sent 29 Dec, correction not separately confirmed. Reviewer: not sent, none found yet.

## 9 Dec 2026 answers relayed by the sponsor
- **Cancelled and completed orders:** counted and shown separately. Implemented (PR #110): closing records an outcome (completed or cancelled); the calendar counts confirmed plus completed and shows cancelled apart. Older closed orders have no outcome until reopened and closed again.
- **Refund method:** closed 16 Dec (Zelle).
- **Data deletion:** keep the standard approach already in force (owner keeps closed enquiries until she erases them; `RETENTION_DAYS` unset). Turnaround wording stays gated for legal review.
- **Allergen matrix and non-cake storage:** closed 16 Dec (neither is published).
- **Photo rebuild:** a deploy hook (`CATALOGUE_REBUILD_HOOK`) at launch activation; no build service chosen yet.

## 12 Dec 2026 answers relayed by the sponsor
- **Allergens and kitchen:** the owner's written answer repeats the 9 Dec record: milk, eggs, wheat, nuts; peanuts, nuts or sesame are used elsewhere in the kitchen. She did not name nut varieties or give a per-product matrix. Nothing new to publish.
- **Storage:** her answer covers cakes only (refrigerated at all times; airtight container in the refrigerator up to one week; freezer up to four weeks), as already recorded. Non-cake products: closed 16 Dec (told at pickup).
- **Refund method:** closed 16 Dec (Zelle).
- **Data deletion turnaround:** CONFIRMED by the sponsor: use the standard approach already in force (owner erases closed enquiries on her own schedule; `RETENTION_DAYS` stays unset). No new turnaround period is promised. Public wording stays behind the legal-review gate.

## 16 Dec 2026 answers from the owner (relayed by the sponsor)
- **Refunds:** if Cakeopedia cancels, the full refund is returned through Zelle "in a day or two". CONFIRMED.
- **Allergens:** "Contains common allergens like wheat, milk, egg, nuts." No dairy-free, gluten-free or allergy-free options. Free-from claims per product are "not needed": none are made. The earlier kitchen cross-contact answer (9 Dec) stands; she did not repeat or change it.
- **Storage (cupcakes, cookies, other items) and hot weather:** instructions are given to the customer at pickup; the website does not need to include them. CONFIRMED: nothing published.
- **Texas cottage-food / launch timing:** the owner wants the website to start now. Her paperwork answer is private and kept out of this repository. Rules for the site: claim no training, certificate or licence, and do not open public enquiries until the state requirements are confirmed privately (B5) and the qualified review agrees. The site may go live first as a portfolio with enquiries closed (B1). Commercial launch still needs its separate authorisations.
- **Older closed orders without an outcome:** leave them as they are. CONFIRMED.
- **Finished site look, colours and logo:** "Yes approved". CONFIRMED.
- **Owner area:** Prices, Photos and order screens raised no issue. Calendar request: enter the number of orders for a day by hand, not only mark it busy. Built 16 Dec 2026 (migration 0025 `day_orders`, "Other orders" field per day); shown beside, never added into, the recorded order count. Needs the migration applied to staging before she sees it.
