# SaloonOS

Enterprise salon operations platform foundation.

## Local development
1. Install Node.js 20+ and PostgreSQL 16+.
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` and `ROOT_DOMAIN`.
3. Run `npm install`, then `npm run dev`.

## Architecture status
- Responsive Montserrat-based salon dashboard and shared shell.
- Drizzle/PostgreSQL schema for platform plans, tenants, branches, users, memberships, CRM, services, appointments, visit history, invoices, print jobs and audit logs.
- PostgreSQL row-level security policy draft for tenant-owned data.
- Host-based tenant slug resolver and permission primitives.

The dashboard still uses illustrative sample data. Authentication/session issuance, complete tenant-scoped repositories, payment provider integration, website editor, public booking workflows, and the FlowDineOS-derived local print agent are not yet complete. Do not deploy this as a production system until migrations, auth, RLS role grants, security tests and isolation tests are finished.


## First platform administrator and salon owner

The one-time bootstrap script provisions the same email as both a platform administrator
(`users.platform_admin = true`) and the owner of an initial active salon tenant with a
main branch. It is idempotent: running it again updates that user's password and restores
the owner membership for the configured tenant.

Never commit credentials or put them in source control. Use a fresh password that has
not been shared in chat. In PowerShell, from the project root:

```powershell
$env:SEED_ADMIN_EMAIL = "your-admin-email@example.com"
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

Run this only after configuring `DATABASE_URL` for the intended SaloonOS database and
applying all migrations. The script does not create a public DNS record or configure
a custom domain; tenant host routing must also be configured before the salon workspace
can be opened on its subdomain.
