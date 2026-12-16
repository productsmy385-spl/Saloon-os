SaloonOS architecture
=====================

Platform surfaces: Super Admin provisions salons, plans, quotas, feature entitlements and audit. Tenant Admin manages branches, staff, roles, customers, services, appointments, POS, inventory, expenses and reports. Public salon website supports editable branding, service catalogue, team, gallery, SEO and booking.

Tenant isolation: Resolve tenant from verified hostname mapping and authenticated membership. Never trust tenant IDs from browser input. Scope every tenant-owned query and mutation. Add PostgreSQL row-level security, composite tenant-aware foreign keys, server-side RBAC and audit events. Platform actions use a separate permission boundary.

Customer record: Preserve customer preferences, previous cut/style, length and technique notes, colour brand/shade/formula/developer details, products used, service visit snapshots, stylist, consented photos, bills and payment references. Keep historical visits immutable and restrict sensitive notes/photos by permission.

Booking: Lifecycle requested, confirmed, checked-in, in-service, completed, cancelled and no-show. Prevent double booking with transactional availability checks. Account for duration, buffers, staff/resource requirements, branch timezone and cancellation policy. Public booking requires rate limits and server-side validation.

Printing: Durable tenant-scoped jobs with idempotency keys, branch, printer, template version and lifecycle state. A local print agent authenticates to one tenant/branch and claims only authorized jobs. Network printers use LAN/Wi-Fi transports; USB uses OS print queue/driver. Separate templates from transports, suppress duplicates, retry safely and audit transitions. Never route by display name alone.

Tenant website routing: target tenant.saloon.com/in using verified host-to-tenant mapping. Verify custom domain ownership and TLS before activation.

Security: server-verified sessions, CSRF protection, validation, output escaping, upload allowlists, signed private media URLs, rate limits, secret management, audit logs and backup/restore drills. Never store raw card data.

Roadmap: design system; auth and tenant resolver; CRM and appointments; POS and print agent; website builder and booking; inventory and reports; isolation tests and production hardening.