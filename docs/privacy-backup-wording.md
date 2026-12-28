# Privacy wording: retention, deletion and backups (DRAFT for owner and legal review)

Status: NOT published. `src/pages/privacy.astro` still says retention and deletion "will be confirmed here before enquiries open". This is proposed wording for the implemented lifecycle, not evidence that production backup schedules, provider retention or deletion acceptance are complete. Do not publish it, or edit the privacy page, until the owner and a legal reviewer approve it. Facts below are limited to what the code and runbook implement; anything marked [OWNER] is a business decision.

## Proposed text
Moved on 29 Dec 2026 to the single review package, [policy-wording-drafts.md](policy-wording-drafts.md) (1A and 1B). Evidence: [qa/policy-claim-evidence.md](qa/policy-claim-evidence.md). This file keeps only the technical background. **The 35 + 35 day lifecycle below has not been confirmed on the live bucket.**

## What the system really does (so the wording stays true)
- Erase (owner action): removes the customer's name, contact, request details and pictures from the live database and the private picture storage; keeps amounts, dates and order numbers. Repeat-safe. Confirmed orders must be closed first.
- Backups: the database is exported daily, encrypted on the owner's PC before upload, and stored in Backblaze B2. Customer pictures are backed up individually, encrypted the same way. The bucket lifecycle hides a backup 35 days after upload and permanently deletes it 35 days after that: about 70 days in the normal case. A hidden backup can still be recovered during those days.
- Therefore: erased data can remain, encrypted, in backups for up to about 70 days. The wording above says so and must not be changed to promise instant erasure from backups.
- After a restore: every previously erased enquiry must be erased again before the restored database is used (see `backup-operations.md`). This is now mechanical: every erasure is recorded by reference in an erasure ledger that is backed up (encrypted) with every database backup, and a tool re-applies it to a restored copy before use (see backup-operations.md). No owner action is needed to keep the list.

## Owner email copies — 29 November update (DRAFT; release hold)
The latest owner request adds submitted customer details (including contact and free-text comments) to owner-only email notifications. Pictures are not attached and remain behind authenticated dashboard access. An email copy is separate from the D1 record and encrypted Backblaze backup: erasure in the app clears its notification snapshot but does not automatically recall delivered mail, remove copies in the owner mailbox, or delete provider-side records. The ~70-day backup lifecycle does not apply to email.

Before enabling real notifications, agree the mailbox retention/deletion procedure, authorized mailbox access, and applicable provider retention with the owner/legal reviewer. Include relevant email copies in deletion-request handling and do not promise automated or immediate deletion across providers. Update the approved public privacy notice to accurately disclose the email workflow; until then preserve the existing closed production gates. Do not send real customer data for testing.

## Browser storage on the customer's device (matches `src/scripts/enquiry-draft.ts`; draft, not published)

- **What is kept:** typed answers, contact kind, consent tick, submission id and the ids of uploaded photos in this tab's sessionStorage; a shrunk preview of each uploaded photo in IndexedDB (shared by all tabs of the site). No tokens, no full-size originals, nothing logged.
- **Expiry:** the draft is dropped when read after 2 hours idle; photo ids and previews after 55 minutes. A saved time more than 60 seconds ahead of the device clock is treated as invalid and dropped (the 60 seconds only absorbs small clock drift; it is not a retention period). Malformed or missing timestamps are dropped the same way.
- **Clearing:** reset, successful send and the 409 path delete only this tab's draft and preview ids, so another open tab keeps its own. Expired previews are swept when the enquiry page next loads.
- **Limit (do not promise more):** code cannot run while the site is closed, so a preview left by a closed tab stays on that device until the customer next opens the enquiry page, or clears browser data. We do not claim the data is physically erased while the browser is closed.
- **Open for qualified review:** whether this device-local storage needs its own notice wording.
