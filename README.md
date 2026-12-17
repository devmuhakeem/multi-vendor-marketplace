# Marketly — Multi-Vendor Marketplace

A responsive multi-vendor marketplace built with Next.js, TypeScript, Tailwind CSS, Prisma and PostgreSQL.

## Development phases
- **Phase 1:** Responsive marketplace foundation, categories, search and vendor highlights.
- **Phase 2:** Product detail pages and persistent shopping cart.
- **Phase 3:** Cart and checkout experience with demonstration coupons.
- **Phase 4:** PostgreSQL/Prisma schema, authentication, vendor review, product and order APIs.
- **Phase 5:** Customer registration/login, live catalogue, vendor dashboard, product publishing and order history.
- **Phase 6:** Paystack checkout and webhook verification, wallet deposits, commission accounting and vendor payout requests.

## Setup
Requirements: Node.js 20+, PostgreSQL 14+, npm.

Copy `.env.example` to `.env` and configure:
- `DATABASE_URL`: PostgreSQL connection string.
- `AUTH_SECRET`: random secret with at least 32 characters.
- `APP_URL`: public application origin (for Paystack callback URLs).
- `PAYSTACK_SECRET_KEY`: Paystack **secret** key stored only on the server. Never expose it with a `NEXT_PUBLIC_` prefix.

Then run:
```bash
npm install
npm run db:generate
npm run db:migrate -- --name init
npm run dev
```
For an existing Phase 4/5 database, create the additive Phase 6 migration:
```bash
npm run db:migrate -- --name phase6_payments_wallet_settlements
```

## Main routes
| Route | Purpose |
|---|---|
| `/` | Marketplace home and demo-featured products |
| `/catalogue` | Live products from approved vendors |
| `/account/register`, `/account/login` | Customer authentication |
| `/vendor` | Vendor application and product inventory |
| `/vendor/earnings` | Vendor earnings and payout requests |
| `/cart`, `/checkout` | Cart and payment checkout |
| `/orders` | Customer order history |
| `/wallet` | Wallet balance, transactions and Paystack deposits |
| `/payment/callback` | Provider payment verification result |

## Phase 6 payment endpoints
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/payments/initialize` | Initialize payment for the signed-in user's order |
| POST | `/api/payments/verify` | Verify a reference directly with Paystack |
| POST | `/api/payments/webhook` | Verify Paystack signature and settle successful payment |
| GET | `/api/wallet` | Wallet balance and recent ledger entries |
| POST | `/api/wallet/deposit` | Start a wallet top-up |
| GET | `/api/vendor/earnings` | Vendor earning and payout history |
| POST | `/api/vendor/payouts` | Request a payout against available earnings |
| PATCH | `/api/admin/payouts/:payoutId` | Admin approve, reject or mark an approved payout paid |

## Commission and payout behavior
- Vendor commission is calculated from the vendor's configured `commissionBps` (default 1,000 basis points / 10%) only after verified order payment.
- Vendor net earnings are recorded per order line.
- Payout requests allocate exact amounts against available earnings. Rejected requests release their allocations; an admin marks an approved request paid after completing the actual transfer.
- Payout transfer to a bank is **not automated** in this phase. Do not mark a payout paid until funds have actually been transferred and reconciled.

## Payment configuration
1. Create/configure a Paystack account and use its test secret key for sandbox testing.
2. Set `PAYSTACK_SECRET_KEY` in the hosting provider's server-side environment settings.
3. Set `APP_URL` to the deployed HTTPS origin.
4. Configure the Paystack webhook URL as `https://YOUR_DOMAIN/api/payments/webhook`.
5. Apply database migrations before testing.
6. Test successful, failed, duplicate webhook, amount mismatch and wallet deposit flows before switching to live keys.

Paystack secret keys must never be committed to GitHub or sent to the browser. Payment status is changed only after server-side verification; the browser redirect alone is not proof of payment.

## Remaining production work
- Vendor bank-account onboarding and automated payout disbursement are not implemented.
- Wallet balance can be funded, but wallet checkout spending, refunds and chargebacks are not implemented.
- Shipping charges, tax, order cancellation/stock release, partial refunds and dispute workflows need implementation.
- Add rate limiting, email verification, password reset, audit logs, monitoring and a security review.
- Existing orders created before Phase 6 remain unpaid; no payment records are created retroactively.
- Configure Paystack and PostgreSQL credentials before expecting live payment features to work.
