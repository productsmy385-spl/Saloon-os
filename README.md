# SaloonOS

Multi-tenant salon operations SaaS platform built with Next.js 15, TypeScript, Drizzle ORM, and PostgreSQL with Row-Level Security (RLS).

## Features
- **Multi-tenant Architecture**: Subdomain routing (`tenantname.saloon.com`), reserved subdomain protection, and PostgreSQL transaction-local RLS (`app.tenant_id`).
- **Super Admin Console (`/platform`)**: Provision salons, manage subscription plans, update tenant statuses, and monitor platform audit logs.
- **Salon Workspace**:
  - **Overview (`/`)**: Live revenue, appointment, customer, and branch metrics.
  - **Appointments (`/appointments`)**: Scheduling, stylist conflict detection, and status history.
  - **Customer CRM (`/customers`)**: Profiles, allergies, marketing/photo consent, and haircut/colour formula visit history.
  - **Services (`/services`)**: Service catalogue, categories, duration, pricing, and active status.
  - **Team & Branches (`/team`)**: Staff roles, branch-level access restrictions, and branch management.
  - **Point of Sale (`/pos`)**: Multi-service billing, discounts, tax, tips, partial payments, refunds, idempotent checkout, and receipt printing.
  - **Inventory (`/inventory`)**: Products, suppliers, purchase orders, FIFO batch tracking, stock balances, and stock movement history.
  - **Reports & Expenses (`/reports`)**: Revenue, payment breakdown, staff/service performance, branch expenses, and CSV export.
  - **Salon Website (`/website`) & Public Booking (`/book/[slug]`)**: Configurable storefront and online appointment booking.
  - **Settings & Printers (`/settings`)**: Salon profile, timezone/currency, and Windows/Network/USB printer registration.
  - **Security & Activity (`/security`, `/activity`)**: Active session overview and tenant audit log.

## Environment Variables
Copy `.env.example` to `.env.local` for local development, or configure these in Railway:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (on Railway: `${{Postgres.DATABASE_URL}}`) |
| `ROOT_DOMAIN` | Root domain for tenant subdomains (e.g. `saloon.com`) |
| `APP_URL` | Canonical public URL of the application |
| `SESSION_SECRET` | Random secret for session signing |
| `DEFAULT_TENANT_SLUG` | Optional fallback tenant slug when accessing the root/Railway URL directly |
| `PRINT_AGENT_TOKEN` | Bearer token for local print agent polling |
| `PRINT_AGENT_TENANT_ID` | Tenant UUID for print agent |
| `PRINT_AGENT_BRANCH_ID` | Branch UUID for print agent |

## Database Setup & Migrations
Migrations live in `db/migrations/` (`0000_base_schema.sql` through `0008_complete_domains.sql`) and are applied in order by `scripts/migrate.ts`, tracked in `_saloonos_migrations`.

```bash
npm install
npm run db:migrate
```

In production (`npm run start`), `scripts/migrate.ts` runs automatically before `next start`.

## Initial Account Provisioning
Provision the initial Platform Administrator + Salon Owner securely via environment variables (never commit passwords):

```powershell
$env:SEED_ADMIN_EMAIL = "gopalakrishnaeerothu@gmail.com"
$env:SEED_ADMIN_NAME = "Platform Administrator"
$env:SEED_ADMIN_PASSWORD = Read-Host "Enter a NEW password for SaloonOS" -AsSecureString
$env:SEED_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new("", $env:SEED_ADMIN_PASSWORD).Password
$env:SEED_OWNER_SALON_NAME = "My Salon"
$env:SEED_OWNER_SALON_SLUG = "my-salon"
$env:SEED_OWNER_BRANCH_NAME = "Main Branch"
$env:SEED_OWNER_BRANCH_CODE = "MAIN"
npm run seed:platform-admin
Remove-Item Env:SEED_ADMIN_PASSWORD
```

## Verification & Build
```bash
npm run typecheck
npm run lint
npm run build
```

## Railway Deployment
1. Create Railway project `SALOON-OS` with a PostgreSQL service and Next.js service.
2. Set `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `ROOT_DOMAIN`, `APP_URL`, `SESSION_SECRET`, and `NODE_ENV=production`.
3. Connect GitHub `productsmy385-spl/Saloon-os` (`main` branch) for automatic deployments.
4. Verify `/api/health` returns `{"ok":true,"database":"connected"}`.
