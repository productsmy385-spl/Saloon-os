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
