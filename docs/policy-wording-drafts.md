# Privacy, cancellation and allergen wording: DRAFTS for owner and legal review

Status: **NOT published and not legal advice.** No public page has been changed. Each section is proposed wording built only from decisions already CONFIRMED in [owner-confirmations](owner-confirmations.md) and behaviour the code implements. Anything in [OWNER] or [LEGAL] brackets is a decision or a check that someone other than the developer must make; delete the bracket only when that person has answered. Do not publish any of this, or edit `src/pages/privacy.astro`, until the owner and a qualified reviewer approve it. The existing [privacy-backup-wording](privacy-backup-wording.md) holds the retention and backup detail; this file assembles it into a full notice and adds the other two.

---

## 1. Privacy notice (replaces the "Your details" draft page)

**Who we are.** Cakeopedia Austin is a home-based custom baking business in North Austin, Texas. Questions about your information: contact@cakeopedia.com.

**What we collect.** When you send an enquiry we receive what you type: your name; how to reach you (email, phone or Instagram handle); the date you need the cake; the number of servings; the flavour and theme you want; any comments; and any pictures you choose to add. We also record which gallery photographs you picked as inspiration. We do not ask for payment details on this website.

**Why we use it.** To reply to your enquiry, give you a quote and manage your order. We do not sell your information or use it for advertising.

**Pictures.** Pictures you add are re-saved without their hidden camera details (such as location) before they are stored, are kept in private storage, and are never shown on this website. Only we can open them.

**Security check.** The enquiry form uses Cloudflare Turnstile to tell people from automated programs. It runs only when you start using the form. [LEGAL: confirm whether Turnstile needs to be named, and whether Cloudflare's own notice should be linked.]

**What your device stores.** The website does not use advertising or analytics trackers. Your "Saved" gallery choices are kept on your own device, in your browser, so you can find them again; they are not sent to us until you send an enquiry. While you fill in an enquiry, your answers are kept in that browser tab so you do not lose them if you look at another page; they are cleared when you send or reset the form, and are not used again after two hours without activity. Small previews of pictures you add are kept in your browser for the same purpose and stop being used after 55 minutes; if you close the site first, a preview can stay on your device until you next open the enquiry page or clear your browser data. [LEGAL: confirm this device-storage wording. No analytics or advertising tools is CONFIRMED (owner, 9 Dec 2026).]

**Who can see your information.** Only Cakeopedia Austin opens enquiries and pictures. We use service providers to run the service: Cloudflare (the website, our database, picture storage and the security check), Resend (the emails we send to ourselves and to you) and Backblaze (encrypted backups). [LEGAL: confirm that listing providers by name is wanted, and whether any further disclosure is required for them.]

**Email.** An enquiry sends us an email notice containing the details you submitted. Pictures are not attached. We do not send an automatic email to you when you submit; if we email you, it is because we are replying to your enquiry. Email copies live in our mailbox and with the email provider, separately from the website's records. [OWNER/LEGAL: agree how long mailbox copies are kept and how they are deleted on request; see privacy-backup-wording.md, "Owner email copies".]

**How long we keep it.** We keep an enquiry and its pictures until we erase it by hand, including after the enquiry is closed. Nothing is deleted automatically. [OWNER/LEGAL: accept this wording; the manual-erasure decision is already CONFIRMED and must not be reopened.]

**Asking us to delete your information.** Email contact@cakeopedia.com with the reference shown on your enquiry confirmation page. We will delete your name, contact details, notes and pictures from our working system. [LEGAL: the owner has decided to promise no response time (12 Dec 2026); confirm no legal deadline must be stated.] We keep only amounts, dates and order numbers that we need for our own financial records, without your personal details. A confirmed order must be closed before its details can be erased.

**Backups.** We keep encrypted backups so we can recover from a failure. If you ask us to delete your information, it is removed from our working system straight away, but a copy can stay in an encrypted backup for up to about 70 days before it is permanently removed. Backups are used only to recover from a failure, and if one is ever restored we delete again everything that was already deleted at someone's request before the restored system is used. Email copies are not part of the backups and are handled as described under "Email".

**Children.** [LEGAL: decide whether a statement is needed; the form is for adults arranging an order.]

**Changes.** [OWNER/LEGAL: effective date and how changes will be shown.]

**Open points** (answers needed before this is published; the deletion approach is already confirmed and promises no response period): whether to name providers; mailbox retention; Turnstile and local-law notices; children; effective date. Provider retention periods and the backup lifecycle must be re-checked against the live accounts before the page claims them; the 70-day figure comes from the implemented bucket lifecycle, not from a verified production setting.

---

## 2. Cancellation, changes and refunds (for How to place an order and the FAQ)

Built only from the CONFIRMED rows in the owner register (section 2). The register marks cancellation PARTIAL: "decision stands, public wording and legal review pending".

**Confirming your order.** An enquiry is a request, not a booking. Your order is confirmed once we have agreed the details and quote with you and received your 50% advance payment. We take payment by Zelle and check it ourselves. [No Zelle details are ever published on the site.]

**Balance.** The remaining 50% is due at least 48 hours before pickup or delivery.

**If you need to change the date.** Please ask at least seven days before your pickup or delivery date. Date changes are subject to our approval and availability.

**Changes to the order.** Once an order is confirmed, we cannot make changes to it. This includes small decoration changes. (Owner, 9 Dec 2026.)

**If you cancel.** Advance and other payments are not refunded when you cancel. [LEGAL: confirm this is acceptable under Texas consumer rules and is shown before the customer pays, for example in the quote email and on the confirmation. The owner chose not to add a statement about free withdrawal before confirmation; do not add one, and do not read that as permission to charge for an enquiry.]

**If we cancel.** If Cakeopedia cancels your order, you receive a full refund. The refund is sent by Zelle within one to two days. [Owner, 9 and 16 Dec 2026. Do not write "business days" and do not promise when the customer's bank will credit the payment.]

**Late pickup.** Keep "Please let us know if you're running late." The owner confirmed on 9 Dec 2026 that there is no late fee, no no-show penalty and no collection deadline to state. Add none.

**Not decided, so not stated:** rush-order terms, weather or illness cancellations.

---

## 3. Ingredients, allergens and dietary requests (for the FAQ, menu note and enquiry form)

### 3a. Statements that can be used now (CONFIRMED, already in `src/data/business.ts`)
- "Made with kosher-certified ingredients." and "Prepared using alcohol-free ingredients." Always shown with their scope: these describe ingredients only. They are not a certification of the finished cakes or the kitchen. Keep that scope note beside them.
- "We are not able to accommodate special dietary requests. Eggless, vegan and gluten-free cakes are not offered."

### 3b. Statements that must NOT be made (register, "Not claimed")
Kosher or halal certification of the kitchen, business or cakes; "allergen-safe", "allergen-free", "nut-free"; "healthy"; "preservative-free".

### 3c. Proposed allergen notice (needs the owner's product facts before use)
> Our cakes are baked in a home kitchen where milk, eggs, wheat, tree nuts, peanuts, soy and sesame are used. We cannot guarantee that any cake is free of any allergen, and cross-contact can happen. If you or a guest has an allergy, please tell us in your enquiry and we will tell you honestly what we can and cannot do. [OWNER/LEGAL: this seven-item list is NOT the complete set of US major allergens. FDA lists nine (milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soy, sesame). Confirm from the real recipes and kitchen which allergens are handled; remove any that are not, add any that are, and make no claim about fish or shellfish without evidence.]

The seven named allergens are only the examples on the Texas DSHS cottage food page (eggs, tree nuts, soy, peanuts, milk, wheat, sesame); they are not a complete category list. The owner has since confirmed common allergens (wheat, milk, egg, nuts) and that no per-product matrix will be published (16 Dec 2026), so no per-product claim is drafted; soy is not confirmed and must come out of the draft above unless she confirms it.

### 3c-bis. Owner answers of 9 Dec 2026 (recorded, not published)
- Ingredient information: milk, eggs, wheat and nuts. Not stated: nut varieties, a per-product matrix, or that every recipe contains every item.
- Kitchen cross-contact: the owner answered yes to peanuts, nuts or sesame elsewhere in the kitchen. Record this separately from ingredients. Make no allergen-free claim.
- Cake storage (cakes only): keep cakes refrigerated; store in an airtight container in the refrigerator for up to one week; store in the freezer for up to four weeks. This is the owner's instruction, not a food-safety assessment. Other items (cupcakes, cookies, others) and hot-weather advice: the owner gives instructions at pickup and does not want them on the site (16 Dec 2026). Publication stays behind the review gates below.

### 3d. Product table (superseded 16 Dec 2026: no per-product matrix will be published; do not send this to the owner)
| Product or flavour | Contains (milk, egg, wheat, tree nut, peanut, soy, sesame, plus fish and crustacean shellfish if any ingredient has them; list any other allergen found) | Cross-contact in the kitchen | Storage and how long it keeps | Needs refrigeration? |
|---|---|---|---|---|
| Each of the 12 custom-cake flavours and 6 Celebration Cake flavours, fillings, frostings, cupcakes, brownies and specialty flavours (Rasmalai, Lemon Blueberry) | [OWNER] | [OWNER] | [OWNER] | [OWNER] |

### 3e. Texas cottage food items that affect this wording (see [compliance-texas-cottage-food](compliance-texas-cottage-food.md))
Per the DSHS page, online sales require the website to show the label information before payment, including the exact statement that the product "was produced in a private residence that is not subject to governmental licensing or inspection", the major allergens used, and extra safe-handling text for refrigerated items. **Whether and where to show these is a [LEGAL] and [OWNER] decision, and whether any item needs refrigeration is open.** The register records that the home-based, not-yet-licensed status is internal context and is never published; that conflicts with the DSHS online-sales label rule, so the owner or an adviser must resolve it before launch. This file does not resolve it. Do not claim a food handler certificate or a DSHS registration number; none is recorded.

---

## 4. Where each approved text would go (no change made)
| Text | Page and file |
|---|---|
| Privacy notice | `src/pages/privacy.astro` |
| Cancellation and changes | `src/pages/how-it-works.astro` (How to place an order) and `src/data/faq.ts` |
| Allergen notice and ingredient statements | `src/data/faq.ts`, `src/pages/menu.astro`, enquiry form note |
| Quote email wording | `worker/communications.ts` templates (owner-triggered only) |

After approval: edit those files, update owner-confirmations to CONFIRMED for the wording, and keep the release gates in [launch-checklist](launch-checklist.md) in step.
