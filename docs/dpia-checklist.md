# Data Protection Impact Assessment (DPIA) checklist

Backend plan 12.5 and Remaining Work Plan 4.5: a DPIA for the marketplace before launch, under Sri Lanka's Personal Data
Protection Act No. 9 of 2022 (core duties from 1 January 2027). This is a working checklist for the owner (and the
lawyer), not a finished assessment. Tick each item, note the evidence, and keep the signed result with the business
records. Repeat it when a new kind of personal data, a new provider or a new use is added.

**Owner:** [name] **DPO:** [name, contact] **Date started:** [date] **Date signed off:** [date]

## 1. Describe the processing

- [ ] Purpose of the service written in two or three sentences (a marketplace connecting Sri Lankan makers with buyers;
      accounts, seller shops, orders and payments, reviews and questions, moderation).
- [ ] People affected: buyers, sellers (often individuals working from home), applicants, admins.
- [ ] Data used: every item in [`data-inventory.md`](data-inventory.md). Confirm it is complete for the version being
      launched (compare with `prisma/schema.prisma`).
- [ ] Volume at launch and expected after a year (accounts, orders a month).
- [ ] Data flows drawn: browser → Cloudflare → web app → PostgreSQL (Neon); worker → Resend; browser → PayHere → notify;
      browser → R2 (uploads); server → R2 (encrypted backups).

## 2. Necessity and proportionality

- [ ] Each data item has a purpose and a lawful basis (privacy notice §2). Nothing is collected "in case".
- [ ] Optional data is optional (phone on the account, address line 2, postal code, social link).
- [ ] Retention periods set and enforced by code (inventory: sessions 7 days idle and 30 days at most, email records 180 days, rate events a
      day, security counts 30 days, backups 30 days); accounting retention confirmed with the accountant.
- [ ] People can see and take their data (`/account/export`) and delete their account (FR-17). Test both on staging
      before launch.
- [ ] Sellers see buyers' delivery details only for their own orders and only until 30 days after delivery (SEC-A10).

## 3. Risks to people and how they are reduced

| Risk | Likelihood / severity (fill in) | Measures in place | Remaining action |
| --- | --- | --- | --- |
| Account takeover (stolen or guessed password) | | Breached-password check, 10+ characters, attempt limits per IP and account (AU-06), Turnstile, two-step required for sellers and admins (AU-02), sessions ended on password change | Encourage buyers to add a passkey |
| A seller's bank details leak | | AES-256-GCM encryption, key outside the database and backups, last 4 digits only, audited and alerted reveals (B11) | Rotate the key yearly (runbook §10) |
| Buyers' home addresses misused by a seller | | Visible only for their own orders and 30 days after delivery; reports and suspension | Seller agreement clause (lawyer) |
| Admin misuse | | Two-step, short admin sessions, append-only audit log, few admins | Review the audit log monthly |
| Database or backup stolen | | Neon encryption at rest, backups encrypted with `age` before upload, no decryption key on the server | Keep the private key offline (runbook §7) |
| Personal data in logs or error reports | | Redaction of known fields and scrubbing of error texts (OPS-01) | Check Sentry's data scrubbing when it is set up |
| Photo metadata reveals a maker's home location | | Public copies re-encoded without metadata; originals in the private bucket | — |
| Payment card data exposure | | Cards entered only on PayHere's page (PAY-01); notifications stored without card fields | — |
| Data kept abroad (cross-border transfer) | | Providers chosen with DPAs; regions recorded | Sign and file each DPA (§4) |
| A breach goes unnoticed | | OPS-06 alerts (failed sign-ins, bad payment signatures, reveals, errors), uptime monitor | Walk through the breach plan once (runbook §11) |
| Staging leaks real people's data | | Staging behind Cloudflare Access, its own database, emails caught by its Mailpit, test accounts only | Never copy production data into staging |

## 4. Processors and cross-border transfers

For each: sign the data processing agreement, record the date, the region and where the signed copy is kept.

| Provider | Role | Region | DPA signed (date, where kept) |
| --- | --- | --- | --- |
| Neon | Database | AWS ap-southeast-1 (Singapore) | |
| Cloudflare | Network, tunnel, Access, Turnstile, R2 files and backups | Global network; R2 Asia-Pacific | |
| [VPS provider] | Server running the app | Singapore | |
| Resend (or SES) | Email | [region] | |
| Sentry | Error reports | [region] | |
| PayHere | Payments | Sri Lanka | |
| GitHub | Code and deploys (no personal data) | — | n/a |

- [ ] Lawyer confirms the PDPA basis for each transfer outside Sri Lanka.

## 5. Consultation and sign-off

- [ ] Lawyer reviewed this DPIA and the privacy notice ([`legal/privacy-notice.md`](legal/privacy-notice.md)).
- [ ] DPO named and published in the privacy notice.
- [ ] Breach response plan read and owners named (`docs/runbook.md` §11, "Breach response").
- [ ] Residual risk accepted by the owner: [signature, date].
- [ ] Review date set (at least yearly, and whenever the data inventory changes): [date].
