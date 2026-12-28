# Cakeopedia Austin: policy review package

**For:** the owner and a qualified reviewer. **Prepared:** 29 December 2026. **Status: DRAFT. Nothing here is published, and it is not legal advice.**

This is the only policy document to review. It replaces the earlier separate drafts. The evidence behind each statement is in [qa/policy-claim-evidence.md](qa/policy-claim-evidence.md). Decisions stay in [owner-confirmations.md](owner-confirmations.md).

**How to use it:** the owner reads parts A, B and the wording. The reviewer reads part D, the wording and the evidence file. Both complete the approval record at the end.

---

## A. Already decided by the owner (please do not reopen)

- Enquiries are kept until the owner erases them. No automatic deletion and no promised response time.
- 50% advance confirms an order; the rest is due at least 48 hours before pickup or delivery. Payment by Zelle.
- Date changes: ask at least seven days ahead, subject to approval. No other changes after confirmation, including small decoration changes.
- Customer cancels: no refund. Cakeopedia cancels: full refund by Zelle within one to two days.
- Late pickup: "please let us know". No late fee, no no-show penalty.
- Pickup: Tech Ridge area, North Austin, 11 AM to 4 PM, 30-minute window. Delivery: extra charge, depends on location, generally weekends, confirmed when we quote.
- Allergens: products contain common allergens such as wheat, milk, egg and nuts. Peanuts, nuts or sesame are also used elsewhere in the kitchen. No product-by-product table. No "free from" claims.
- Eggless, vegan and gluten-free cakes are not offered.
- No advertising or analytics tools on the website.
- No automatic email to customers.

## B. New decisions the owner needs to make

1. **Which goes first?** Recommended: publish the website as a portfolio with enquiries closed, using the short privacy notice (wording 1A). The full notice (1B) is then needed only before enquiries open.
2. **Enquiry emails.** Each enquiry will also arrive in the business Gmail inbox. How long are those emails kept, and who deletes them when a customer asks? The website cannot delete them.
3. **Who can see enquiries.** Two people can open them today: the owner, and Mazhar, who runs the website. Is that right, and is wording 1B accurate about it?
4. **Soy and other allergens.** Please check the packets of the ingredients you buy, especially Nutella, Lotus Biscoff, chocolate and sprinkles. Do any list soy, or another allergen not named in part A? We will only state what you confirm.
5. **Food handler course.** The state requires it for the person who operates a home food business. Answer privately, not in this repository.
6. **Labels.** What do your box labels say today, and would you rather show your address or a state registration number?
7. **Date.** What date should the notices show? (Suggested: the day they are published.)

## C. Technical facts Mazhar needs to confirm

These are account settings that could not be read with the access available. Each takes a minute or two.

1. **Backblaze:** bucket `cakeopedia-austin-backups`, Lifecycle Settings, rule for `backups/`. Expected: hide after **35** days, delete **35** days after hiding. An older project note says 1 day instead of the second 35, so the "about 70 days" wording must not be published until this is seen.
2. **Cloudflare plan:** Workers & Pages, Plans: Free or Paid? This decides whether the database's built-in recovery history is 7 or 30 days.
3. **Cloudflare Web Analytics:** is `cakeopedia.com` listed or switched on? Cloudflare turns it on by default for sites like this one. It should be off, to match the owner's decision.
4. **Cloudflare Workers logs:** Worker `cakeopedia`, Settings, Observability: on or off? If on, logs are kept for up to 7 days.
5. **Resend plan:** the published retention for Free, Pro and Scale is 30 days. Confirm the account is on one of these.
6. **Cloudflare Access:** the people allowed into the owner area are only the two named in B3.
7. **Email forwarding:** Cloudflare Email Routing sends `contact@cakeopedia.com` only to the business Gmail inbox.

## D. Questions for the qualified reviewer

1. **Online-sales rule.** Texas law requires label information to be posted on the website before payment when a home food business sells through the internet. Our site takes enquiries only: the price is agreed later and the advance is paid by Zelle. Does the rule still apply? Does it apply to a portfolio site that shows a menu and prices?
2. **Required statement.** If it applies, the site must say that the product "was produced in a private residence that is not subject to governmental licensing or inspection". The footer, home and story pages say the cakes are baked at home, but the exact state wording appears nowhere. Must it, and where?
3. **Refrigerated products.** The owner tells customers to keep cakes refrigerated. Which products count as needing temperature control for safety (for example Rasmalai, lemon curd, ganache, cream or buttercream)? For those, the state requires registration, extra labels and safe temperatures.
4. **Training.** What must be completed before products are sold or publicly offered?
5. **Privacy law.** The Texas privacy act generally exempts small businesses. Does the exemption cover Cakeopedia? If not, the 45-day response rule and other notice contents apply, and "no promised response time" would need to change.
6. **Refund terms.** Is "no refund if you cancel" acceptable, including the 50% advance and very early cancellations? Where must the customer see it before paying?
7. **Allergen wording.** Is wording 3 enough? Must the allergens in each product be shown before payment, given that no product table will be published?
8. **Ingredient claims.** "Made with kosher-certified ingredients" and "Prepared using alcohol-free ingredients" are on the menu. What proof should the owner keep? (For example, standard vanilla extract contains alcohol.)
9. **Storage advice.** The cake care page already says some leftovers can be frozen for up to four weeks. The owner also advises up to one week in the refrigerator. What evidence is needed before publishing either?
10. **Notice details.** Should providers be named? Is a statement about children, a link to Cloudflare's Turnstile notice, or more about browser storage needed?

## E. What must be done before each step

| Step | Must be done first |
|---|---|
| Closed production deployment (no web address) | Privacy notice 1A or 1B approved and recorded below; Mazhar's authorization |
| Portfolio website, enquiries closed | All of the above; D1, D2 and D8 answered for a site showing a menu; the freezing advice in D9 accepted or removed; C3 checked; (iPhone and screen-reader checks passed on 29 December); domain authorization |
| Taking enquiries from the public | Food handler certificate; screen-reader check of the open enquiry form; D1 to D7 answered; wording 1B, 2 and 3 approved; C1, C2 and C5 to C7 confirmed; owner's authorization |
| Email notifications to the owner | B2 decided; a live email test; separate authorization |

Search engines can find the site from the moment the domain is attached.

## F. Optional, after launch

- A page showing past versions of the notices.
- Automatic deletion of old closed enquiries (built, switched off; the owner chose manual deletion).
- A reminder to clear old enquiry emails from Gmail.

---

# Exact proposed wording

Text in [square brackets] is not decided or not proven. It must be settled or removed before publishing.

## 1A. Privacy notice: portfolio website, enquiries closed

> **Your privacy**
>
> Cakeopedia Austin is a custom baking business in North Austin, Texas. Questions about your information: contact@cakeopedia.com.
>
> **This website.** Online enquiries are not open yet, so this website does not ask for your name, contact details or pictures. We do not use advertising or analytics tools.
>
> **Your saved photographs.** If you save photographs from our galleries, your choices are kept in your own browser until you remove them or clear your browser data. They are not sent to us.
>
> **Hosting.** Cloudflare delivers this website. Like any web host, it processes technical details such as your IP address to deliver pages and keep the site secure.
>
> **If you contact us.** If you email us or message us on Instagram, we use what you send to reply to you. We do not sell it.
>
> **Changes.** We will update this page before online enquiries open. Last updated: [date].

## 1B. Privacy notice: enquiries open

> **Your privacy**
>
> **Who we are.** Cakeopedia Austin is a custom baking business in North Austin, Texas. Questions about your information: contact@cakeopedia.com.
>
> **What we collect.** When you send an enquiry we receive your name, how to reach you (email, phone or Instagram), the date you need the cake, the size and number of servings, the flavour and theme, any comments, any gallery photographs you chose, and any pictures you added. Please do not include health or payment details. If we agree an order, we also keep the quote, payment dates and amounts, and messages we send you from our order system.
>
> **Pictures.** A picture is uploaded to our private storage as soon as you add it, before you press Send. If you do not send the enquiry, we delete it automatically, normally within about a day. Hidden details such as location are removed before a picture is stored. Your pictures are never shown on this website.
>
> **Why we use it.** To reply to you, give you a quote and manage your order. We do not sell your information or use it for advertising.
>
> **Security check.** When you start filling in the form, Cloudflare Turnstile checks that you are a person. Cloudflare receives technical details such as your IP address and browser type. We also keep a scrambled code made from your network address, for up to about a day, to limit misuse.
>
> **What your browser stores.** We do not use advertising or analytics tools. Your browser keeps:
> - your saved gallery photographs, until you remove them or clear your browser data;
> - your unfinished answers, in that browser tab only. They are cleared when you send or reset the form, and are not used after two hours without activity;
> - small previews of pictures you added. They are not used after 55 minutes. If you close the site first, a preview can stay on your device until you next open the enquiry page or clear your browser data.
>
> **Who can see it.** Your enquiry can be opened by the owner and by the person who runs our website. Our service providers store or process it for us: Cloudflare (website, database, pictures, email forwarding and the security check), Resend (sending email), Google (our Gmail inbox) and Backblaze (encrypted backups).
>
> **Email.** Your enquiry is also sent to our own inbox. It contains the details you typed and the gallery photographs you chose, but not the pictures you added. We do not send you an automatic email. We keep these emails for [period, B2].
>
> **How long we keep it.** We keep an enquiry you have sent, and its pictures, until we erase it ourselves. We do not delete sent enquiries automatically.
>
> **Asking us to delete it.** Email contact@cakeopedia.com with the reference from your confirmation page. We handle requests by hand. [Response time only if D5 requires one.] If you have a confirmed order, we close the order first. When we erase your enquiry, your name, contact details, comments and pictures are removed from our website's records. We keep the reference, order dates, amounts and status for our financial records, and which gallery photographs were chosen. We also delete our own email copies [how, B2].
>
> **Copies that take longer to disappear.** After we erase your enquiry, older copies can remain for a time: in our database provider's recovery history for up to [7 or 30, C2] days, in our email provider's records for up to [30, C5] days, and in our encrypted backups for up to about [70, C1] days. We use backups only to recover from a failure. If we ever restore one, we erase again everything already erased before we use it.
>
> [Children: only if D10 requires it.]
>
> **Changes.** If we change this notice, we will update this page and its date. Last updated: [date].

## 2. Ordering, changes and cancellation

> **Confirming your order.** An enquiry is not a booking. Your order is confirmed once we have agreed the details and quote with you and received your 50% advance payment by Zelle.
>
> **Balance.** The remaining 50% is due at least 48 hours before pickup or delivery.
>
> **Pickup or delivery.** Pickup is from the Tech Ridge area in North Austin, 11 AM–4 PM, with a 30-minute window. Delivery is available for an extra charge, depends on your location and is generally on weekends. We confirm whether we can reach you when we quote. If you are running late, please let us know.
>
> **Changing the date.** Please ask at least seven days before your pickup or delivery date. Date changes depend on our approval and availability.
>
> **Other changes.** Once an order is confirmed we cannot change it, including small decoration changes.
>
> **If you cancel.** Payments, including the advance, are not refunded. [D6]
>
> **If we cancel.** You receive a full refund by Zelle within one to two days.

Not decided, so not stated: rush orders, and cancellations caused by weather or illness.

## 3. Ingredients and allergens

> **Ingredients.** Our products contain common allergens, including wheat, milk, eggs and nuts. [Add soy or others only if confirmed, B4.]
>
> **Our kitchen.** Peanuts, nuts and sesame are also used in our kitchen, so any product may come into contact with them.
>
> We cannot promise that any product is free from an allergen. If you or a guest has an allergy, please ask us before you order. We do not offer eggless, vegan or gluten-free cakes.

Do not claim: certified kitchen or cakes, allergen-free, nut-free, healthy, preservative-free, inspected or licensed.

## 4. Storage (do not publish until D3 and D9 are answered)

Owner's instruction, for cakes only: keep refrigerated; up to one week in an airtight container in the refrigerator; up to four weeks in the freezer. This is the owner's advice and has not been assessed for food safety. Other products: instructions are given at pickup.

## 5. Statement for home-made food (publish only if D1 and D2 require it)

> THIS PRODUCT WAS PRODUCED IN A PRIVATE RESIDENCE THAT IS NOT SUBJECT TO GOVERNMENTAL LICENSING OR INSPECTION.

The label rules also ask for the business name, address or state registration number, product name and allergens; refrigerated products also need the date made and a safe-handling statement.

---

# Approval record

This repository is public: fill in the private copy, and record only the role, decision and date here. "Approved with changes" must include the changed text. Do not write private or medical reasons here.

| Item | Decision (approved / with changes / not approved) | Name and role | Date | Changes or conditions |
|---|---|---|---|---|
| 1A Portfolio privacy notice: owner | | | | |
| 1A Portfolio privacy notice: reviewer | | | | |
| 1B Full privacy notice: owner | | | | |
| 1B Full privacy notice: reviewer | | | | |
| 2 Ordering and cancellation: owner | | | | |
| 2 Ordering and cancellation: reviewer | | | | |
| 3 Allergens: owner | | | | |
| 3 Allergens: reviewer | | | | |
| 4 Storage advice, including the freezing advice already on the care page: owner and reviewer | | | | |
| 5 Home-made food statement: owner and reviewer | | | | |

After approval, engineering puts the text in `src/pages/privacy.astro` (1A or 1B), `src/pages/how-it-works.astro` and `src/data/faq.ts` (2), `src/data/faq.ts` and `src/pages/menu.astro` (3), records the approval in `owner-confirmations.md`, sets `privacyApproved`, then rebuilds and reruns every release check.
