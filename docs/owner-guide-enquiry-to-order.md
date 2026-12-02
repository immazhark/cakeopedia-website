# Owner guide: from enquiry to finished order (SKELETON)

Status: skeleton only. Fill after go-live from the real admin, using a fake test customer. Do not include real customer data in any screenshot.
Sources for the text below: `worker/communications.ts`, `worker/erase.ts`, `docs/owner-confirmations.md`. Re-verify every label against the live screens.

## Before capturing (checklist)
- [ ] `NOTIFICATIONS_ENABLED=1`, Resend key, `MAIL_FROM`, `MAIL_REPLY_TO`, `OWNER_EMAIL` set on the target environment
- [ ] `RETENTION_DAYS` decision made (off, or 30+ days)
- [ ] Privacy and retention wording approved
- [ ] One end-to-end test enquiry run with a fake customer (own email address)
- [ ] Screenshots taken at one consistent size, desktop and phone where useful

---

## 1. The whole cycle at a glance
[DIAGRAM: one-page flow, customer lane and owner lane. Enquiry -> owner email -> review -> reply -> quote -> deposit -> confirmation -> reminder -> close]

Key rules (keep as plain text):
- Nothing is sent to a customer unless the owner clicks Send.
- No customer accounts, no online checkout, no customer status page. Email is the only channel back to the customer.

## 2. Customer: sending an enquiry
| Step | What the customer does | Screenshot |
|---|---|---|
| 2.1 | Opens the enquiry form | [SCREENSHOT: form, top] |
| 2.2 | Fills in cake request, date, pickup or delivery | [SCREENSHOT: form, details] |
| 2.3 | Gives contact details (email recommended) | [SCREENSHOT: contact field and kind selector] |
| 2.4 | Optionally adds up to 3 inspiration pictures | [SCREENSHOT: upload step] |
| 2.5 | Submits and sees the on-screen confirmation (no automatic email) | [SCREENSHOT: success page with reference] |

Note: what the customer is told about reply time ("generally the same or next weekday").

## 3. Owner: receiving and reviewing
| Step | What happens | Screenshot |
|---|---|---|
| 3.1 | Owner notification email arrives (details, picture count, link) | [SCREENSHOT: owner email] |
| 3.2 | Link opens the enquiry in the admin page; sign-in if asked | [SCREENSHOT: admin sign-in] [SCREENSHOT: enquiry open] |
| 3.3 | Reading the enquiry: details, pictures, history | [SCREENSHOT: enquiry detail] [SCREENSHOT: picture viewer] |

## 4. Owner: recording the quote and agreement
| Step | What happens | Screenshot |
|---|---|---|
| 4.1 | Add the quote: total, deposit, date, time, pickup or delivery | [SCREENSHOT: quote form] |
| 4.2 | Add agreed design notes | [SCREENSHOT: design notes field] |
| 4.3 | Rasmalai flavour: price is personal quotation, none shown publicly | [SCREENSHOT: quote with Rasmalai note, if shown] |
| 4.4 | Busy dates, if used | [SCREENSHOT: busy dates] |

## 5. Owner: telling the customer (the Send step)
| Step | What happens | Screenshot |
|---|---|---|
| 5.1 | Open the Messages panel | [SCREENSHOT: Messages panel, empty] |
| 5.2 | Choose a starting draft: Reply, Quotation, Confirmation, Reminder | [SCREENSHOT: template picker] |
| 5.3 | Read and edit the draft | [SCREENSHOT: draft in editor] |
| 5.4 | Click Send | [SCREENSHOT: send button] |
| 5.5 | Check the result in the message history | [SCREENSHOT: history showing "accepted"] |

Explain in text:
- "Accepted" means the email service took it. It does not prove inbox delivery.
- A failed send can be retried within 23 hours. After that, write a new message.
- A double click will not send twice.
- If the customer left no email, the system gives no draft: contact them by the phone or Instagram they gave. [SCREENSHOT: the "no email" message]

## 6. Customer: what they receive
| Email | When | Screenshot |
|---|---|---|
| Reply | Owner's first response | [SCREENSHOT: customer inbox, reply] |
| Quotation | Total, deposit, balance, due date, design notes | [SCREENSHOT: quotation email] |
| Confirmation | After deposit is recorded | [SCREENSHOT: confirmation email] |
| Reminder | Balance still outstanding | [SCREENSHOT: reminder email] |

Customer replies go to the owner's own mailbox, not the admin page. [SCREENSHOT: reply arriving in owner mailbox]
Order is confirmed once the deposit is received.

## 7. Owner: deposit, confirmation, balance, finishing
| Step | What happens | Screenshot |
|---|---|---|
| 7.1 | Record the deposit received | [SCREENSHOT: payment entry] |
| 7.2 | Send the Confirmation email | [SCREENSHOT: confirmation draft] |
| 7.3 | Record the balance when paid; send a Reminder if due | [SCREENSHOT: balance state] |
| 7.4 | Close the enquiry when finished | [SCREENSHOT: close action] |

## 8. What happens to the data
Text (confirm against final privacy wording):
- Everything stays in the private system and admin page. Nothing appears on the public site.
- Pictures are in private storage, never public.
- Nothing is deleted automatically unless retention is switched on (minimum 30 days). It removes only enquiries the owner has closed and that have been quiet that long. Open, quoted and confirmed orders are never touched.
- The owner can erase a customer at any time. Removed: contact, request text, pictures, queued message content, notes. Kept: amounts, dates, versions.

| Step | Screenshot |
|---|---|
| Erase action and typing the reference to confirm | [SCREENSHOT: erase dialog] |
| Result after erasure | [SCREENSHOT: erased enquiry] |

## 9. If something goes wrong
- Email shows failed or unknown: [SCREENSHOT] retry or write a new message
- "Mail not enabled": settings missing, tell the developer
- Customer did not receive it: ask them to check spam; resend as a new message
- Cannot sign in: [FILL IN once the sign-in method is final]

## 10. Quick reference card
[ONE-PAGE: the owner's weekly routine in 6 lines, with the admin link]
