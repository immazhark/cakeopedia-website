# Owner decision register (canonical)

The one place that records what the owner has decided, what she has seen and approved, and what is genuinely still open. Read this before asking the owner anything. Do not create another register; update this one. Code is the source of truth for facts and prices: `src/data/business.ts`, `pricing.ts`, `catalogue.ts`, `serving.ts`, `faq.ts`.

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
| Derived Couture Atelier colours | Forest #0E1711, atelier #16241A, champagne #E9B764 derived from the palette. | AWAITING FINAL ACCEPTANCE | frozen design; she approves by reviewing the site |
| Logo | Chef-hat script logo, "Custom baked goods", supplied by the owner and in use (footer, structured data, favicon). | AWAITING FINAL ACCEPTANCE | sponsor 2026-11-29 |
| Owner portrait | No personal photograph; do not ask again unless she chooses to change this. | CONFIRMED | repo (owner-acceptance s.2) |
| Founder story | Hyderabad homemade treats, lockdown recipe experiments, cakes for friends and college celebrations, orders, continuing in Austin. Text only. | AWAITING FINAL ACCEPTANCE (wording approval only) | repo (owner-brief); live on home and /story/ |
| Portfolio titles | Photographed cakes carry accurate descriptive working titles (for example "Blush roses", "Fruit and figs"). Specific names are optional: she may supply them. These are portfolio titles, distinct from the actual product and flavour names in the menu. | CONFIRMED (optional names) | sponsor 2026-11-29 |

## 2. Ordering and fulfilment (enquiry-led: no checkout, no automatic booking or payment)
| Item | Decision (wording is qualified, never a guarantee) | Status | Source |
|---|---|---|---|
| Reply time | Generally the same or next weekday. | CONFIRMED | repo ("same or next day"), relayed 2026-11-29 ("weekday") |
| Lead time | About two weeks' notice recommended; short-notice requests subject to availability. | CONFIRMED | repo |
| Pickup | SUPERSEDED 2 Dec 2026 by section 3a (Tech Ridge area, 11 AM–4 PM, 30-minute window). Exact pickup address stays private. | CONFIRMED | owner, 2 Dec 2026 |
| Delivery | Paid, depends on location, generally weekends. North Austin. | PARTIAL: exact ZIP codes/boundaries and charges or pricing method unanswered | repo, relayed 2026-11-29 |
| Payment | Zelle, verified manually by the owner. No payment identifier is ever published. | CONFIRMED | repo |
| Deposit | 50% advance confirms the order; remaining 50% due at least 48 hours before pickup or delivery. | CONFIRMED | repo, 26 Nov |
| Rescheduling | At least seven days ahead, subject to approval. | CONFIRMED (final wording pending) | relayed 2026-11-29 |
| Cancellation | If Cakeopedia cancels: full refund. If the customer cancels: no refund. No changes after confirmation. | PARTIAL: decision stands, public wording and legal review pending, so not published | repo, 26 Nov |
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
| Tiered cakes | An earlier conversation recorded two-tier 8+6 $250, 7+5 $220, mini 6+4 $180 and three-tier from $350. The code and the 26 Nov freeze treat every multi-tier cake as quote-only. Not changed and not published until she confirms these are current starting prices. | PARTIAL | relayed 2026-11-29 vs repo; `cakeStartingPrice` |
| Celebration Cake | $75, 6", two layers, 8-10 servings, round or heart, six flavours, no fondant. | CONFIRMED | repo |
| Cupcakes | $80 per dozen, minimum one dozen, one flavour per dozen, no topping or filling surcharge. | CONFIRMED | repo (27 Nov) |
| Brownies | Box of nine $35; Fudge Delight Slab $40; topping upgrade +$10 per box or slab (Nutella, Lotus Biscoff, ganache). | CONFIRMED | repo |
| Add-ons (custom cakes) | Artificial flowers $15; fondant accents $20; acrylic topper $20 (size and availability). | CONFIRMED | repo |
| Flavours | 12 custom-cake and six Celebration Cake flavours with descriptions, in business.ts. | CONFIRMED | repo |
| Menu currency | Menus date from Jun-Aug 2024; she flags any change while reviewing /menu/. | AWAITING FINAL ACCEPTANCE | repo |
| Rasmalai on vanilla cupcakes | A 2026-11-29 instruction asked to remove a Rasmalai "topping" from vanilla cupcakes. No record of a cupcake "topping" list exists in the repo or its history; `business.ts` lists Rasmalai only as a filling option, which the compliance note also treats as a filling. Left unchanged until the owner confirms which she means. | UNANSWERED | repo (searched docs and git history 2026-11-29) |
| Narrow cupcake points | (a) Are caramel and chocolate ganache one filling or two? (b) With several dozen, may each dozen be a different flavour? | UNANSWERED | repo (owner-acceptance s.3) |

### 3a. Owner amendments of 2 Dec 2026 (supersede conflicting earlier rows above)
| Item | Decision | Status | Source |
|---|---|---|---|
| Specialty Flavours | A separate "Specialty Flavours" section in Menu and Pricing and an optgroup in the enquiry selector: exactly **Rasmalai +$15** and **Lemon Blueberry +$15**, "on the applicable cake price". Note: "Specialty flavours are available for an additional $15 on the applicable cake price." They are not repeated in the regular list. All other flavours and prices unchanged. This supersedes the 29 Nov "no Rasmalai amount" row and the "Extra charges for Rasmalai cake." note (both retired). Not decided, so left to the personal quotation: whether the charge applies per tier, per batch or to other products. Single source: `src/data/pricing.ts` (`SPECIALTY_FLAVOUR_CENTS`, `specialtySurchargeCents`); the Worker never accepts a client amount. | CONFIRMED | owner, 2 Dec 2026 |
| Pickup | Tech Ridge area in North Austin; hours 11 AM–4 PM; a 30-minute pickup window; "If you are running late, please let us know." Shown on the enquiry form, FAQ and How to place an order (`fulfilment.pickup`). Supersedes "usually weekends, generally 10 AM to 5 PM". No address, pickup days, late fee, cancellation penalty or booking system. | CONFIRMED | owner, 2 Dec 2026 |
| Individual cakes | No individual cake pages, names, descriptions, category labels per photo or detail dialogs. Galleries are photographs only; a simple image viewer is kept. Old `/creations/<slug>/` URLs 301 to their category; `/creations/` to `/collections/`. Internal ids, alt text and media are kept. | CONFIRMED | owner, 2 Dec 2026 |
| Home inspiration | Heading "Find your inspiration." with three compact side-by-side cards: Floral Cakes, Custom Theme Cakes, Vintage Cakes. | CONFIRMED | owner, 2 Dec 2026 |
| Use as inspiration | Customers pick gallery photographs on the site instead of screenshots. Up to three pictures in total (implementation default: the limit is combined across website-selected and uploaded pictures unless the owner says otherwise). Sent as validated internal ids, never URLs or image copies; the owner's email and dashboard show which photographs were chosen. Personal uploads stay. | CONFIRMED (combined limit is a default) | owner, 2 Dec 2026 |
| Next photographs | The owner will send more photographs within days; galleries and media pipeline are built to absorb them. | OPEN (waiting on assets) | owner, 2 Dec 2026 |

## 4. Ingredients and dietary
| Item | Decision | Status | Source |
|---|---|---|---|
| Ingredient statements | Kosher-certified ingredients/products; alcohol-free ingredients. Always shown with their scope: ingredients only, not a certification of the finished cakes or the kitchen. | CONFIRMED | repo |
| Special diets | No special dietary requests accepted; eggless, vegan and gluten-free cakes not offered. | CONFIRMED | repo |
| Not claimed | Kosher or halal certification of kitchen, business or cakes; allergen-safe; healthy; preservative-free. | CONFIRMED | repo |
| Allergens, cross-contact, storage, refrigeration | Product-specific allergen matrix, cross-contact handling, storage and shelf life. | UNANSWERED (owner/compliance) | repo |

## 5. Legal, compliance, media, launch
| Item | Decision | Status | Source |
|---|---|---|---|
| Texas cottage food | The business is home-based and not government-licensed yet; internal context only, never published. Whether any item is time/temperature-controlled (cream, custard, Rasmalai), food handler training and label details are open; see compliance-texas-cottage-food.md. | UNANSWERED (owner/compliance) | repo; sponsor 2026-11-29 |
| Privacy, retention, backups wording | Draft in privacy-backup-wording.md; nothing legal is published until approved. | AWAITING FINAL ACCEPTANCE | repo |
| Photographs and clips | All shown photographs, clips and the logo are owner-supplied and cleared. Excluded and staying out: bow/Samaa, Lego, Huda items. To confirm at acceptance: lettering visible on the Mini cakes photo/clip and the flags on the tiered red-floral photo, and "Hajj Mubarak" on the fruit cake. | AWAITING FINAL ACCEPTANCE | sponsor 2026-11-29 (cleared); frozen handover (lettering notes) |
| Staging visual review on mobile | Sponsor reviewed protected closed staging version `a4336d7f` (main `ab57aa2`, incl. 44px hero indicators below 360px) on a phone after the 26/26 closed smoke: "all looks good to me on mobile as well". Covers the closed site's look and navigation only, not screen reader, the open enquiry/upload flow, the lettering/flags item above or policy wording. Owner (item 1 in s.6) still gives final visual acceptance unless the sponsor states it covers her. | ACCEPTED (sponsor, scoped) | sponsor in chat, 2026-12-08 |
| Commercial launch | Separate authorisations, each given on its own: production setup, DNS cutover, first backup and drill, opening public enquiries, search consoles. The commercial launch restriction stands. | UNANSWERED (owner) | repo (owner-acceptance s.4) |

## 6. What the owner is actually asked (nothing else)
1. Visual acceptance of the finished site, derived colours and logo.
2. Delivery boundaries (ZIP codes) and delivery fees.
3. Allergens, cross-contact, storage and Texas cottage-food matters.
4. Confirmation of the lettering/flags listed under media above.
5. The two cupcake points, changes to the displayed menu or the tiered starting prices, and approval of privacy and cancellation wording.

## 7. Superseded records (kept for history; do not use their pending lists)
`owner-questionnaire.md` (now a pointer), the pending lists in `content-status.md`, `shared-context-and-decisions.md` s.11, `owner-brief.md` and `business.ts` `pending`, and the frozen handover `OWNER-CONFIRMATIONS.md`.
