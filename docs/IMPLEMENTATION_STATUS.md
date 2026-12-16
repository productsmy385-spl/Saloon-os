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
