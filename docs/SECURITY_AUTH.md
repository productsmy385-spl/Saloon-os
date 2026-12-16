# Authentication baseline

- Passwords are verified with bcrypt; no password is returned to the browser.
- Sessions use 256-bit random opaque tokens. Only SHA-256 digests are stored in PostgreSQL.
- Session cookies are HttpOnly, SameSite=Lax, path-wide, and Secure in production; sessions expire after 14 days.
- There is no public registration endpoint. Accounts must be provisioned by an administrator.
- The middleware is an early redirect only. Server-side routes and data access must still call `getCurrentUser()` and enforce tenant membership/permissions. Never treat the presence of a cookie alone as authorization.
- Run migration `0002_sessions.sql` after the base schema has been migrated.

## Create the first platform administrator

Set `DATABASE_URL`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (minimum 12 characters), and optionally `SEED_ADMIN_NAME`, then run `npm run seed:platform-admin`. Use a secret manager for production and remove the seed credentials from the environment after use.

## Remaining security work

Tenant-scoped transaction binding, membership-aware authorization for every API, RLS FORCE policies under a non-owner DB role, CSRF/origin checks for cookie-authenticated mutations, rate limiting, password reset/MFA, and integration tests are still required before production.
