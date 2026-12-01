# Marketly — Multi-Vendor Marketplace

A responsive multi-vendor marketplace built with Next.js, TypeScript, Tailwind CSS, Prisma and PostgreSQL.

## Development phases

### Phase 1 — Marketplace foundation
- Responsive marketplace homepage and navigation
- Category browsing, search, promotional sections and vendor highlights

### Phase 2 — Product discovery
- Product detail routes, galleries and option selection
- Shared browser-persisted cart foundation

### Phase 3 — Cart and checkout experience
- Dedicated cart with quantity updates, removal and vendor subtotals
- Frontend demonstration coupons and delivery estimates

### Phase 4 — Backend foundation
- PostgreSQL relational schema managed by Prisma
- Hashed-password accounts and signed HTTP-only session cookies
- Customer authentication, vendor applications and administrator vendor review
- Public product catalogue, product creation and customer order APIs
- Server-side pricing, coupon validation and transactional inventory reservation
- Order, vendor, coupon and wallet-ledger data models

### Phase 5 — Frontend/backend integration
- Customer registration and sign-in pages
- Live database-backed catalogue at `/catalogue`
- Vendor application and seller dashboard at `/vendor`
- Approved vendors can publish products and view inventory
- Checkout submits orders to the authenticated order API
- Customer order history at `/orders`
- Cart IDs support both demo products and database product IDs

## Requirements and setup

- Node.js 20+
- PostgreSQL 14+
- npm

Install dependencies, copy `.env.example` to `.env`, configure `DATABASE_URL` and a strong `AUTH_SECRET` (at least 32 characters), then run:

```bash
npm install
npm run db:generate
npm run db:migrate -- --name init
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Never commit real environment credentials.

## Main routes

| Route | Purpose |
|---|---|
| `/` | Marketplace landing page and original demo products |
| `/catalogue` | Live database-backed products from approved vendors |
| `/account/register` | Customer account registration |
| `/account/login` | Sign in |
| `/vendor` | Vendor application, product publishing and inventory |
| `/cart` | Browser-persisted shopping cart |
| `/checkout` | Authenticated server-side order creation |
| `/orders` | Customer order history |

## Backend API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Database connectivity |
| POST | `/api/auth/register` | Create customer account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Clear session |
| GET | `/api/auth/me` | Current signed-in user |
| POST | `/api/vendors/apply` | Submit vendor application |
| GET | `/api/vendors/me` | Current user's vendor application |
| GET/POST | `/api/products` | Browse or create products |
| GET | `/api/vendor/products` | Current approved vendor's inventory |
| GET/POST | `/api/orders` | Read order history or create an order |
| PATCH | `/api/admin/vendors/:vendorId/review` | Admin-only vendor review |

## Important limitations before production

- The homepage's original featured products remain demonstration data. The live database catalogue is at `/catalogue`; only its database product IDs can be checked out through the order API.
- The database must be configured and migrated before registration, live catalogue, vendor or order features can work.
- Vendor applications require administrator approval before product publishing. An administrator account must be provisioned securely outside public registration.
- Orders are created unpaid and inventory is reserved. Payment, reservation expiry/release, delivery pricing, refunds, wallet deposits/withdrawals, commissions and vendor payouts are not implemented.
- Coupons must already exist in PostgreSQL to be accepted at checkout. The old demo coupon codes are not automatically seeded into the database.
- Product image URLs are supplied by vendors; image upload/storage is not implemented.
- Add rate limiting, email verification, password reset, audit logging, monitoring and security review before production.
- Database credentials were not supplied during this phase, so migrations and live API tests have not been run.

## Production commands

```bash
npm run build
npm start
```
