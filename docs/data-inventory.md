# Personal data inventory (DB-12)

Every place CeyLiving keeps personal data: what it is, why it is kept, for how long, and who can see it. Required by
backend plan 12.5 and Sri Lanka's Personal Data Protection Act No. 9 of 2022 (PDPA). The privacy notice
([`legal/privacy-notice.md`](legal/privacy-notice.md)) and the DPIA ([`dpia-checklist.md`](dpia-checklist.md)) are built
from this list.

**Keep it current:** any change that adds or changes a column, log field, email or third party holding personal data
updates this file in the same pull request (backend plan section 19). Last full review: B15, 2026-11-21, against
`prisma/schema.prisma` at that commit.

**Who sees it**, in the tables below:

- **The person**: the account owner, on their own pages and in "Download my data" (`/account/export`, FR-17).
- **Public**: anyone, on public pages.
- **Seller**: the shop owner, on their own seller pages only (SEC-A5: never another shop's data).
- **Admin**: CeyLiving staff with the admin role, in `/admin` (sellers and admins need two-step sign-in, AU-02).
- **Operator**: whoever holds the server, database and backups (today, the owner). Reads data only to run the service
  or answer a legal request.

**Account deletion** (FR-17, `lib/server/services/privacy.ts`) is the "delete my account" button: it anonymises or
deletes the rows marked so below, in one transaction. "Kept while the account exists" means until that button or an
admin closure.

## 1. Accounts and sign-in

| Table.column | What | Purpose | Retention | Who sees it |
| --- | --- | --- | --- | --- |
| `users.name` | Full name | Account, orders, posts' author name | Account lifetime; replaced by "Former member" on deletion | Person, admin; public as author of reviews and questions; seller on their orders |
| `users.email` | Email address | Sign-in, every email the service sends | Account lifetime; replaced by `deleted-<id>@invalid` on deletion | Person, admin |
| `users.phone` | Mobile number (optional) | Contact about orders | Account lifetime; removed on deletion | Person, admin |
| `users.email_verified`, `two_factor_enabled`, `role`, `posting_restriction`, `muted_until`, `restriction_reason` | Account state, moderation status and reason | Security (AU-01, AU-02), moderation (RULE-M3) | Account lifetime; restriction cleared on deletion | Person (own restriction), admin |
| `users.image` | Not used (Better Auth column) | — | Always empty | — |
| `accounts.password` | Password hash (Better Auth, scrypt) | Sign-in | Until changed; deleted on account deletion (AU-11) | Nobody (hash only) |
| `accounts.*_token`, `id_token` | Not used (no social sign-in) | — | Always empty | — |
| `sessions.token`, `user_agent`, `ip_address` | Session cookie value, browser name, a **stand-in** for the IP (a keyed hash, B12) | Keep the person signed in; "your sessions" | 7 days idle, 30 days at most; admins 2 hours idle, 12 hours at most (AU-03); deleted on sign-out, password change, role change, deletion; expired ones removed daily | Person (browser only), nobody else |
| `two_factors.secret`, `backup_codes` | Authenticator secret (encrypted by Better Auth), recovery codes (keyed hashes) | Two-step sign-in (AU-02) | Until turned off; deleted on account deletion | Nobody |
| `passkeys.public_key`, `name`, `device_type`, `aaguid` | Passkey public key and the name the person gave it | Passkey sign-in | Until removed; deleted on account deletion | Person |
| `verifications.identifier`, `value` | One-time email links (confirm, reset) | AU-01, password reset | 60 minutes; expired ones removed daily | Nobody |
| `rate_limits.key` | Sign-in attempt counters keyed by **IP hash** and path (12.4) | Stop password guessing (AU-06) | Deleted an hour after the window starts (`rateLimits.prune`) | Nobody |
| `rate_events.user_id`, `kind`, `at` | Who did a limited action when | Per-person limits (asks, reports, uploads) | One day (`maintenance.cleanup`); deleted on account deletion | Nobody |

## 2. Selling

| Table.column | What | Purpose | Retention | Who sees it |
| --- | --- | --- | --- | --- |
| `seller_applications.applicant_name`, `phone`, `business_reg_no` | Applicant's name, mobile, business registration number | Deciding the application (FR-2a) | Kept with the decision; name, phone and registration number removed on account deletion | Person, admin |
| `seller_applications.address_*` | Workshop address | Where orders ship from; checking the applicant | As above; street and city removed on deletion (district kept) | Person, admin |
| `seller_applications.story`, `shop_name`, `craft`, `social_url`, `work_photo_ids`, `admin_note`, `decided_by_id` | The application and the admin's decision | FR-2a, RULE-A2 | Kept for the record | Person (not the admin note), admin |
| `uploads` (`owner_id`, `storage_key`, size, type) + the files in R2 | Every uploaded photo: items, shop logo and banner, **application photos** (private bucket) | SEC-07 | Item and shop photos: while used. Unfinished uploads deleted after a day. Application photos of deleted accounts deleted by `maintenance.cleanup` (B09). Originals keep camera metadata (can include GPS) in the **private** bucket only; public copies are re-encoded without metadata | Item/shop photos: public. Application photos and originals: admin only |
| `shops.owner_name`, `story`, `quote`, `district`, `portrait_*` | The maker's name, story, district and portrait | The public shop page | While the shop exists | Public |
| `shop_payout_accounts.account_name`, `bank_name`, `branch` | Account holder and bank | Weekly payouts (BR-11) | While the shop exists; deleted with the account once nothing is owed | Seller, admin |
| `shop_payout_accounts.account_number_enc` | Bank account number, **AES-256-GCM encrypted** (B11, 12.4) | Paying the seller | As above | Seller and admins see the last 4 digits only (`account_last4`); an admin can reveal the full number to make a transfer, with their password, and each reveal is audited and alerted (B11) |
| `shops.payout_hold_reason` | Why payouts are held (chargebacks) | PAY-09 | Until released | Seller, admin |
| `payouts.reference` | Bank transfer reference | Accounting | Kept (accounting records) | Seller, admin |

## 3. Buying

| Table.column | What | Purpose | Retention | Who sees it |
| --- | --- | --- | --- | --- |
| `addresses.*` (`recipient_name`, `line1`, `line2`, `city`, `district`, `postal_code`, `phone`) | Saved delivery addresses | Faster checkout | Until deleted by the person; all deleted on account deletion | Person |
| `orders.shipping_address` (JSON: name, lines, city, district, postal code, phone) | The address an order went to | Delivery, returns, disputes, accounting | Kept (accounting and disputes). On account deletion the name becomes "Former member" and the phone is removed; the street address stays with the order record | Person; **the seller only while the order is open and for 30 days after delivery** (SEC-A10, B03c); admin |
| `orders.customer_id`, totals, `placed_at`, `paid_at`, `idempotency_key` | Who bought what, when | Orders, BR-06 to BR-09 | Kept (accounting) | Person, admin; seller sees their own part |
| `order_items.customization` | Personalisation text the buyer typed (e.g. a name to engrave) | Making the item | Kept with the order | Person, the seller, admin |
| `seller_orders.courier_name`, `tracking_ref`, `cancel_reason` | Delivery details | BR-14 | Kept with the order | Person, seller, admin |
| `payments.provider_payment_id`, `method`, `status_code`, `raw` | PayHere's payment reference and result. **No card data**: PayHere's card holder name, card number and expiry are dropped before storing (PAY-01) | Proof of payment, refunds, reconciliation (PAY-08) | Kept (accounting) | Admin |
| `refunds.reason`, `provider_ref`, `failure` | Refund records | PAY-07 | Kept (accounting) | Admin; the buyer and seller see the outcome |
| `custom_requests.customer_name`, `message`, quote fields | A buyer's custom order request to one maker | FR-14 | Kept; name replaced on account deletion | Person, that seller, admin |

## 4. Community content

| Table.column | What | Purpose | Retention | Who sees it |
| --- | --- | --- | --- | --- |
| `reviews.author_id`, `author_name`, `rating`, `comment`, `seller_reply` | Verified reviews | FR-12 | Kept; author name replaced on account deletion | Public (unless hidden); admin always |
| `product_questions.*`, `product_answers.*` (`author_name`, `body`) | Questions and answers on items | FR-11 | As reviews | Public (unless hidden); admin |
| `reports.reporter_id`, `reason`, `details`, `resolved_by_id` | Who reported what | FR-13 | Kept for moderation history | Admin only; **the reported person is never told who reported them** |
| `helpful_votes.user_id` | Who marked a post helpful | FR-19 | Deleted on account deletion | Nobody (counts only) |
| `notifications.title`, `href` | In-app notifications | Telling the person about orders, decisions | Deleted on account deletion | Person |

## 5. Email

| Table.column | What | Purpose | Retention | Who sees it |
| --- | --- | --- | --- | --- |
| `email_deliveries.user_id`, `template`, `dedupe_key`, `provider_message_id` | One row per email sent | B10: send once, retry, alert on failure | 180 days after it finished (`maintenance.cleanup`) | Admin (`/admin/emails`, no content) |
| `email_deliveries.data`, `to_address` | The email's template data (may include a sign-in link or order details) and, for the "account deleted" email only, the old address | Sending | Cleared (CHECK constraint) as soon as the email is sent, failed or skipped | Nobody |
| Email content at the provider | Every email's recipient and content | Delivery | Resend's retention (see DPA); staging: the staging Mailpit keeps the newest 500 messages in memory | Resend; operator |

## 6. Security and operations

| Where | What | Purpose | Retention | Who sees it |
| --- | --- | --- | --- | --- |
| `audit_log.actor_id`, `action`, `target_*`, `reason`, `before`, `after`, `ip_hash`, `request_id` | Every admin action and scheduled change, with a **keyed IP hash**, never the IP | SEC-A9, accountability | Kept (append-only: the app can't change or delete it, DB-09) | Admin |
| `ops_event_counts` | Counts per kind per 5 minutes; no person, IP or id | Security alerts (A09) | 30 days | Admin (totals only) |
| `ops_alerts`, `ops_checkpoints` | When alerts and backups ran | OPS-06/07 | Kept, one row per kind | Admin |
| Application logs (stdout → Docker `json-file`, 5 × 10 MB per service) | Request path, status, timings, request id, user id on some events. Emails, phones, addresses, account numbers, tokens and cookies are **redacted** (OPS-01, `redacted-keys.ts`); error texts are scrubbed (`scrub-text.ts`) | Debugging, incident response | Rotated: about the last 50 MB per service | Operator |
| Error reporting (Sentry, when set up in Phase 4) | Same redaction rules as logs | Error alerts | Sentry's plan retention | Operator |
| Cloudflare (tunnel, Access, Turnstile) | Visitors' IPs, request metadata, Turnstile signals | Network delivery, bot protection, staging access | Cloudflare's retention (see DPA) | Cloudflare; operator (dashboard) |
| `pg_dump` backups in R2 (`ceyliving-backups`) | **Everything above** that is in the database, encrypted with `age` before it leaves the server | Disaster recovery (runbook §7–8) | 30 days (bucket lifecycle rule). Deleted accounts stay in older backups until they expire; a restore re-runs no deletions, so after a restore check `/admin/audit-log` for deletions since the backup and repeat them | Operator, with the offline private key only |
| Neon point-in-time history | The database's change history | Recovery | The Neon plan's history window | Operator |
| Browser storage | Cart and wishlist in `localStorage`; session cookie | Cart before sign-in; staying signed in | Until cleared; cookie 7 days idle, 30 days at most | The person's own browser |

## 7. Not collected

Card numbers, CVVs and card holder names (PayHere's page takes them, PAY-01); real IP addresses in the database (keyed
hashes and stand-ins only, 12.4); national identity card numbers; dates of birth; precise location (photos' GPS
metadata is stripped from every public copy).

## 8. Where it is stored (cross-border transfer)

All of it is outside Sri Lanka: database on Neon (AWS ap-southeast-1, Singapore), files and backups on Cloudflare R2
(Asia-Pacific), the server at the VPS provider (Singapore), email through Resend, network through Cloudflare, errors
through Sentry. Each is a processor; their data processing agreements must be signed and recorded before launch
([`dpia-checklist.md`](dpia-checklist.md) §4).
