# Phase 1: Foundation

Source: Ddotsmedia Business Portal — Revised Build Plan (Phase 1 row).
Duration: about 2 weeks. Claude Code model: Sonnet for RLS and auth; Haiku for UI.

## Exit gate
Tenant A cannot read Tenant B in automated tests. This must pass on every PR.

## Scope
- Auth: Better Auth. Sessions, email verification, MFA for admins.
- Tenants: create, plan, status. Admin tenant list and audit view.
- Memberships: a user can belong to many tenants. Role lives on membership.
- Roles and permissions: a fixed role set, checked in app code and enforced by RLS.
- Row-level security on every tenant table (see below).
- Audit log: every write to a business table and every auth event writes an `audit_event`.
- Design tokens and i18n keys from day 1 (English strings in keys, no hard-coded copy).
- App shell: sign-in, tenant switcher, navigation frame, empty states.
- Jobs: pg-boss wired to the worker, with one no-op job as a health probe.

## Out of scope (Phase 2+)
Customers, catalogue, quotes, contracts, documents, portal, reports, payments, Arabic UI.

## Data model (Phase 1 tables)
| Table | Key columns | Rules |
|---|---|---|
| tenant | id (UUIDv7), name, plan, status, time_zone (default Asia/Dubai), created_at | Not tenant-scoped itself; access via membership |
| user | id, email (unique, lowercased), email_verified_at, mfa_enabled | Global, not tenant-scoped |
| membership | id, tenant_id, user_id, role, status | Unique (tenant_id, user_id); role enum |
| session | id, user_id, tenant_id (nullable), expires_at | Managed by Better Auth |
| audit_event | id, tenant_id, actor_user_id, action, entity, entity_id, before, after, ip, created_at | Append-only: no UPDATE/DELETE grants |

Every table except `tenant`, `user` and `session` carries `tenant_id NOT NULL` and a RLS policy. Money is numeric(14,2) with a currency column. Times are stored UTC.

## Row-level security
- Each request runs inside a transaction that sets `SET LOCAL app.tenant_id = '<uuid>'` after the membership check.
- Policy on every tenant table: `USING (tenant_id = current_setting('app.tenant_id')::uuid)` and the same for `WITH CHECK`.
- The app connects as a non-owner role. Table owner and superuser are never used at runtime.
- A request without a tenant context sees no rows (the setting is unset, so the policy matches nothing).

## Roles (initial)
- `owner`: everything in the tenant, including billing and member management.
- `admin`: members and settings, no billing.
- `member`: work within granted modules.
Permission checks run in `packages/core` and are also covered by RLS. A role change takes effect on the next request.

## Repo changes
- `packages/db`: Prisma schema for the tables above; migration that creates RLS policies and the audit append-only grant.
- `packages/core`: tenant context helper, membership and role checks, audit writer.
- `apps/web`: sign-in, tenant switcher, app shell, tenant admin pages.
- `apps/worker`: pg-boss setup and probe job.
- `docs/adr/`: ADR for Better Auth choice and RLS session-variable approach.

## Tests
1. Isolation (required): two tenants seeded; every tenant table queried as Tenant A returns zero Tenant B rows, including direct SQL without app checks. Runs on every PR.
2. Write isolation: an insert with another tenant's `tenant_id` is rejected by `WITH CHECK`.
3. Membership: a user with no membership in a tenant gets 403 on that tenant's routes.
4. Audit: a membership change writes one `audit_event` with before and after.
5. Auth: sign-up, verify, sign-in, sign-out, MFA enrol for admin.
6. Playwright smoke: sign in, switch tenant, see that tenant's name.

## Acceptance
- All tests above green in CI.
- `docker compose up` gives a working sign-in against the local DB on port 5433.
- Health check still green at `/api/health`.
- No table in the Phase 1 list lacks RLS (checked by a test that reads `pg_class.relrowsecurity`).

## Open questions
- Whether `user` must be tenant-scoped for SSO later (default: no).
- Session cookie domain once the portal has its own domain (open decision in the plan).
