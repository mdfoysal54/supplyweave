# SupplyWeave ERP

*"Weave Visibility. Streamline Supply."*

A cloud-native ERP starter for manufacturers, importers, wholesalers, and
trading businesses. This is a **working, runnable core** of the full
SupplyWeave spec — auth, suppliers, products/inventory, purchase orders with
goods receiving, and double-entry accounting that posts automatically when
other modules transact. It's built to be extended module-by-module (Sales,
Logistics, LC/import management, etc. — see the Prisma schema, which already
models most of those entities, and the roadmap at the bottom).

---

## 1. What's actually implemented vs. modeled

| Area | Status |
|---|---|
| Auth (JWT cookie, bcrypt, RBAC, rate-limited login, audit log) | Working |
| Suppliers (list, create, REST API) | Working |
| Products & Inventory (list, create, stock levels, REST API) | Working |
| Purchase Orders (multi-line create, REST API) | Working |
| Goods Receipt -> auto inventory update + auto journal entry | Working |
| Accounting (trial balance, journal viewer, balanced-entry engine) | Working |
| Executive dashboard (live KPIs, low-stock alerts) | Working |
| Sales, Logistics, LC/Import, Fixed Assets, full approval workflows | Modeled in the Prisma schema, not yet wired to UI/actions |

The database schema (`prisma/schema.prisma`) already includes tables for
Customers, Sales Orders, Invoices, Warehouses, Stock Movements, and the full
Chart of Accounts — so extending into Sales or Logistics is mostly "add a
page + a server action," not "redesign the data model."

---

## 2. Tech stack

- **Frontend + Backend**: Next.js 15 (App Router, TypeScript, Server
  Components, Server Actions) — one codebase instead of a separate NestJS
  service, so there's less to run and deploy. REST endpoints under `/api/*`
  are also exposed for external integrations.
- **Database**: PostgreSQL via Prisma ORM
- **Styling**: Tailwind CSS
- **Auth**: JWT in an httpOnly cookie (`jose`), passwords hashed with `bcryptjs`
- **Validation**: Zod on every mutation

---

## 3. Prerequisites

- Node.js 20+ and npm
- Docker Desktop (for Postgres) — or a local/hosted Postgres instance
- Git (optional, if you want version control)

---

## 4. Run it locally

```bash
# 1. Unzip the project and enter it
cd supplyweave

# 2. Install dependencies
npm install

# 3. Start Postgres
docker compose up -d

# 4. Copy env file (already pre-filled to match docker-compose.yml)
cp .env.example .env
# Open .env and replace JWT_SECRET with a long random string, e.g.:
#   openssl rand -base64 48

# 5. Create the database schema
npx prisma migrate dev --name init

# 6. Seed demo data (admin user, chart of accounts, sample supplier/products)
npm run db:seed

# 7. Start the app
npm run dev
```

Open **http://localhost:3000** — you'll be redirected to `/login`.

**Demo login:**
```
Email:    admin@supplyweave.local
Password: Admin@12345
```

Change or delete this account before going anywhere near production.

### Try the core flow
1. Go to **Products** -> confirm the 3 seeded products exist.
2. Go to **Suppliers** -> confirm "Global Textile Traders Ltd." exists.
3. Go to **Purchase Orders** -> create a new PO against that supplier.
4. Open the PO -> **Receive goods** -> watch:
   - `Products` page: on-hand stock increases
   - `Accounting` page: a new balanced journal entry appears (Debit
     Inventory / Credit Accounts Payable), and the trial balance stays
     balanced.

That receive-goods action is the "everything is connected, no isolated
modules" requirement from the spec, implemented for real.

---

## 5. Running without Docker

If you already have Postgres running locally or hosted (Supabase, Neon, RDS,
etc.), just point `DATABASE_URL` in `.env` at it and skip `docker compose up`:

```
DATABASE_URL="postgresql://user:password@host:5432/dbname"
```

---

## 6. Production build

```bash
npm run build
npm start
```

Set real environment variables (never commit `.env`):
- `DATABASE_URL` — production Postgres connection string, ideally with
  connection pooling (PgBouncer / Prisma Accelerate) under load
- `JWT_SECRET` — long random value, different from dev, rotated periodically
- `NODE_ENV=production`

Recommended hosting: any Node host (Vercel, Railway, Fly.io, a VPS with
Docker) for the app, plus a managed Postgres (RDS, Supabase, Neon, Cloud
SQL). Put the app behind HTTPS always — the session cookie is only marked
`secure` when `NODE_ENV=production`, so it needs TLS in front of it.

---

## 7. Security notes (what's in place, what you must add)

**Already implemented:**
- Passwords hashed with bcrypt (cost factor 12), never stored in plain text
- Sessions are JWTs in httpOnly, sameSite=lax cookies — not readable by
  client-side JS, mitigating XSS token theft
- Login is rate-limited per IP (5 attempts / 10 minutes) — swap the
  in-memory map in `src/app/api/auth/login/route.ts` for Redis before
  running more than one server instance
- All protected routes require a valid session via `middleware.ts`
- Role checks (`requireRole`) gate every mutation — e.g. only
  `ADMIN`/`PROCUREMENT_MANAGER` can create suppliers or POs, only
  `WAREHOUSE_MANAGER`/`ADMIN` can receive goods
- Every create/receive action writes an `AuditLog` row (who, what, when)
- All inputs validated with Zod before touching the database
- SQL injection isn't possible through Prisma's parameterized queries
- Money fields use `Decimal`, not floating point, to avoid rounding drift

**You should add before production:**
- Multi-factor authentication (the spec calls for MFA — not implemented here)
- Password reset flow / email verification
- Move the rate limiter to Redis (see above)
- CSRF: Server Actions have built-in origin checking in Next.js, but if you
  add more raw `/api` POST routes consumed by third parties, add explicit
  CSRF tokens or rely on the httpOnly-cookie + sameSite=lax combination
  plus API keys for machine-to-machine calls
- Field-level encryption for banking details (`Supplier.bankInfo` is stored
  as plain JSON right now)
- Backups: enable automated daily backups + point-in-time recovery on
  whatever Postgres host you choose
- A proper secrets manager (Vault, AWS Secrets Manager, etc.) instead of
  a `.env` file in production

---

## 8. Project structure

```
supplyweave/
├── prisma/
│   ├── schema.prisma       # Full data model — all modules
│   └── seed.ts             # Chart of accounts + demo data
├── src/
│   ├── app/
│   │   ├── login/                  # Public login page
│   │   ├── (app)/                  # Protected app shell (sidebar layout)
│   │   │   ├── dashboard/
│   │   │   ├── suppliers/
│   │   │   ├── products/
│   │   │   ├── purchase-orders/
│   │   │   │   └── [id]/           # PO detail + receive-goods
│   │   │   └── accounting/
│   │   └── api/                    # REST endpoints (suppliers, products, POs, auth)
│   ├── actions/             # Server Actions (mutations) per module
│   ├── components/          # Shared UI + forms
│   ├── lib/
│   │   ├── prisma.ts        # DB client singleton
│   │   ├── auth.ts          # Session, hashing, role gate, audit logging
│   │   └── accounting.ts    # Balanced double-entry posting engine
│   └── middleware.ts        # Route protection
├── docker-compose.yml       # Local Postgres
└── .env.example
```

---

## 9. Roadmap to the full spec

The schema already supports these — building them out is mostly UI + server
actions following the same pattern as Purchase Orders:

1. **Sales module**: Quotation -> Sales Order -> Packing -> Shipment ->
   Invoice -> Payment, mirroring the PO -> GRN -> Accounting pattern already
   built.
2. **Logistics**: shipment tracking statuses, and on "Delivered," auto-reduce
   inventory + post COGS (Debit COGS / Credit Inventory), same pattern as
   goods receipt.
3. **Purchase Requisition approval workflow**: the `PurchaseRequisition`
   model and `PRStatus` enum exist — add a multi-step approval UI
   (Employee -> Dept Head -> Procurement Manager -> Finance).
4. **Letter of Credit / import management**: add an `LC` model plus a page
   walking through the LC lifecycle described in the spec.
5. **Dashboards**: extend `/accounting` and `/dashboard` with Recharts
   line/bar/pie visualizations once there's enough transaction volume to
   chart.
6. **Multi-warehouse transfers, batch/serial tracking, cycle counts**: the
   `StockItem` / `StockMovement` models support this; add transfer and count
   workflows.
7. **MFA, SSO/OAuth, API keys for third parties**: layer onto the existing
   `lib/auth.ts`.

Build these one module at a time, the same way Purchase Orders was built:
Prisma model -> server action with Zod validation + role check -> page ->
(optional) REST endpoint. That's the repeatable pattern for the rest of the
ERP.
