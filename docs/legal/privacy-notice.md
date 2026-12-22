# Privacy notice: draft structure with placeholders

> **Not legal text and not published.** This is a structure for your Sri Lankan lawyer to write the real notice from
> (Remaining Work Plan 4.4, backend plan 12.5). The facts in it come from
> [`../data-inventory.md`](../data-inventory.md); every `[LAWYER: …]` and `[OWNER: …]` marker must be replaced, and the
> lawyer must approve the final wording, before it appears on the site at `/privacy`. Publishing it as a page is a
> separate task once the text is final.

**Last updated:** [OWNER: date]

## 1. Who we are

CeyLiving ([OWNER: legal name of the business, registration number, registered address]) runs the marketplace at
[OWNER: domain]. For the Personal Data Protection Act No. 9 of 2022 we are the **controller** of the personal data
described here.

**Data Protection Officer:** [OWNER: name or role], [OWNER: email address], [OWNER: postal address]. [LAWYER: confirm
the DPO requirements and how to register or publish the DPO with the Data Protection Authority.]

## 2. What we collect and why

[LAWYER: rewrite in plain language; keep the lawful basis for each.]

| What | Why | Lawful basis |
| --- | --- | --- |
| Name, email, password (stored only as a hash), optional mobile number | Your account and signing in | [LAWYER: contract] |
| Authenticator app or passkey details | Two-step sign-in for sellers and admins | [LAWYER: contract / legitimate interest (security)] |
| Delivery addresses and the name and phone on an order | Delivering your order, returns and disputes | [LAWYER: contract] |
| Order and payment records (PayHere's reference, amount, method; never your card number) | Taking payment, refunds, accounting | [LAWYER: contract / legal obligation (tax records)] |
| Seller applications: name, mobile, address, business registration number, photos of your work | Deciding whether to open your shop | [LAWYER: steps before a contract] |
| Shop profile: your name, story, district, photos | Your public shop page | [LAWYER: contract] |
| Bank account details (stored encrypted) | Paying sellers | [LAWYER: contract] |
| Reviews, questions, answers, reports | The community features; moderation | [LAWYER: contract / legitimate interest] |
| Security records: a keyed fingerprint of your IP address (never the address itself), sign-in attempt counts, admin action logs | Preventing abuse and keeping the service secure | [LAWYER: legitimate interest] |
| Emails we send you | Telling you about your account and orders | [LAWYER: contract] |

We do not collect card numbers (PayHere's own page takes them), national identity numbers, dates of birth or your
precise location. Photo location data is removed from every photo shown publicly.

[LAWYER: marketing emails: none today. Add consent wording if that changes.]

## 3. Who sees it

- **Sellers** see the name, delivery address and phone on orders for their own shop, while the order is open and for
  30 days after delivery.
- **The public** sees your name on reviews, questions and answers you post, and a seller's shop profile.
- **CeyLiving staff** (admins) see what they need to run the service, review applications, moderate and handle
  payments. Viewing a seller's full bank account number is logged every time.
- **Service providers** that process data for us (section 5).
- [LAWYER: authorities, on a lawful request; describe the process.]

## 4. How long we keep it

[LAWYER: confirm the periods, especially for accounting records under Sri Lankan tax law.]

- Your account data: while your account exists. When you delete your account we remove or anonymise your name, email,
  phone, saved addresses, notifications and sign-in data at once.
- Orders and payments: kept for [LAWYER: years] for accounting and disputes; after account deletion the order keeps the
  delivery address but not your name or phone.
- Email records: 180 days. Security logs: up to 30 days. Backups: 30 days, then deleted.
- The full list: [OWNER: link to a public summary of `docs/data-inventory.md`, or include it here].

## 5. Where it is stored (outside Sri Lanka)

Our providers store data outside Sri Lanka: [OWNER: confirm each and its region] Neon (database, Singapore), Cloudflare
(network, file storage and backups), [OWNER: VPS provider] (server, Singapore), Resend (email), Sentry (error
reports), PayHere (payments, Sri Lanka). We have data processing agreements with each. [LAWYER: describe the
cross-border transfer basis under the PDPA and any adequacy or safeguard requirements.]

## 6. Your rights

[LAWYER: list the rights under the PDPA (access, correction, erasure, objection, withdrawal of consent, …) and the
response time.]

- **Download your data:** Account > Profile > "Download my data".
- **Delete your account:** Account > Profile > "Delete my account" (not possible while an order is on its way or a
  payout is owed to you).
- **Correct your data:** edit your profile and addresses, or contact the DPO.
- **Complain:** to the DPO above, or to the Data Protection Authority of Sri Lanka ([LAWYER: contact details]).

## 7. Security

Passwords are hashed; bank account numbers are encrypted; sellers and admins sign in with two steps; every admin action
is logged; backups are encrypted before they leave our server. If a breach is likely to harm you, we will tell you and
the Data Protection Authority [LAWYER: "without undue delay" / the required period] (see the breach plan in
`docs/runbook.md`).

## 8. Cookies

One session cookie to keep you signed in (until 7 days of inactivity, and 30 days at most), and your cart and wishlist stored in your own browser.
Cloudflare Turnstile (the "are you a person" check) runs on sign-up and some sign-in pages. [LAWYER: confirm whether a
cookie banner is needed; there are no advertising or analytics cookies today.]

## 9. Changes

[LAWYER: how changes are announced.]
