# Implementation status — 16 December 2026

## Added in this increment
- Customer directory experience (sample data only).
- Appointment day view (sample data only).
- Platform tenant overview (sample data only).
- Salon website editor concept (sample data only).
- POS checkout shell (sample data only).
- Navigation now routes to real page components.
- Initial Drizzle schema and RLS policy draft from prior increment.

## Important limitations
These pages are UI prototypes and are not connected to database writes. There is no production authentication, user provisioning, payment processing, tenant-scoped repository layer, real booking availability engine, or print agent yet. Do not expose the platform console publicly until platform-admin authorization exists. RLS SQL is a policy draft and requires a migration ordering and non-owner application DB role before relying on it.

## Next engineering gates
1. Build migrations and verify clean database bootstrap.
2. Add secure authentication and session management.
3. Derive tenant membership server-side and bind each DB transaction to tenant context.
4. Add integration tests proving cross-tenant reads/writes are denied.
5. Implement real CRUD and audit event writes.
6. Build print agent with tenant-scoped claim leases and idempotent delivery.


## Tenant authorization foundation (December 2026)

- Tenant resolution uses the canonical Host header and maps a validated subdomain slug to a tenant record.
- Workspace access requires an authenticated user, an active/trial tenant, and a membership for that tenant.
- Membership lookup and branch visibility run inside a PostgreSQL transaction with transaction-local `app.tenant_id`.
- Permission checks are applied to the dashboard, customer, appointment, POS, and website routes.
- RLS is enabled and forced for tenant-owned tables in `db/migrations/0001_tenant_rls.sql`.

This is a foundation, not a complete production security sign-off. Generate and apply the base Drizzle schema migration first, then apply `0002_sessions.sql` and the RLS SQL migration in the correct deployment sequence. Use a dedicated application database role that does not own the tables and has no `BYPASSRLS`. Every future API handler and data mutation must use the tenant access context and enforce the relevant permission. Automated cross-tenant isolation tests, branch-level enforcement, rate limiting, CSRF/origin checks, and production build verification remain outstanding.
