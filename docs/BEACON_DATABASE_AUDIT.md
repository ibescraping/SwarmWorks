# BIG5 Beacon database audit

**Checked:** 2026-12-13  
**Project:** BIG5 Beacon — Lovable Development Control Plane  
**Live project ID:** `8f50540a-ed09-4c55-acd5-e67ff7104de0`  
**Schema source:** `drizzle/migrations/0000_create_beacon_control_plane.sql`  
**Scope:** Read-only checks against the enabled Lovable-managed Supabase database. No production rows were inserted or changed.

## Current live state

The five Beacon tables are present: `beacon_projects`, `beacon_workers`, `beacon_missions`, `beacon_messages`, and `beacon_events`. All five have row-level security enabled. Their authenticated SELECT/INSERT/UPDATE policies scope access to `owner_id = auth.uid()`. The current tables contain zero rows.

The five-role seed function `beacon_ensure_workers()` is executable by `authenticated` and not by `anon`. Trigger/helper functions that are marked `SECURITY DEFINER` are restricted to `service_role` and the database owner. `beacon_log_event()` is not executable by `authenticated` or `anon`.

## Findings requiring schema-owner action

### 1. Table grants include TRUNCATE for anon and authenticated

Live privilege checks returned:

- `has_table_privilege('anon', 'public.beacon_projects', 'TRUNCATE') = true`
- `has_table_privilege('authenticated', 'public.beacon_projects', 'TRUNCATE') = true`
- `has_table_privilege('anon', 'public.beacon_events', 'DELETE') = true`

The role grant listing showed broad table privileges for both `anon` and `authenticated` on all five Beacon tables. Row-level security does not govern PostgreSQL `TRUNCATE`, and none of the current Beacon policies grants row-level DELETE. This is a least-privilege configuration issue that must be reviewed before production rollout. The audit did not exercise destructive operations.

**Recommended schema action:** revoke `TRUNCATE`, `REFERENCES`, and `TRIGGER` from `anon` and `authenticated` on all five Beacon tables; revoke unnecessary `DELETE` as well. Then grant only the table operations the application actually uses, preserving owner-scoped RLS for row access. Confirm the effective privileges again after the migration.

### 2. Secret matcher rejects arbitrary 64-character hexadecimal strings

The live function correctly rejected a sample bearer credential and a credential-shaped token inside JSON, and accepted ordinary JSON. It also returned true for any 64-character hexadecimal string, including an embedded SHA-256 evidence digest:

- 40-character hexadecimal commit-like string: accepted.
- 64-character hexadecimal digest: rejected.
- `evidence sha256: <64 hex characters>`: rejected.
- ordinary JSON: accepted.
- token-shaped credential embedded in JSON: rejected.

This broad 64-hex matcher can reject non-secret evidence hashes and audit metadata. It should be narrowed to known credential patterns or credential-bearing fields, rather than treating every SHA-256 digest as a secret.

### 3. Composite foreign-key lookup indexes are missing

The live index catalog has single-column indexes for several foreign-key columns, but it does not have matching composite indexes for the owner-scoped foreign keys. The referencing-side indexes to consider are:

- `beacon_workers(project_id, owner_id)`
- `beacon_workers(current_mission_id, owner_id)`
- `beacon_missions(project_id, owner_id)`
- `beacon_missions(worker_id, owner_id)`
- `beacon_messages(mission_id, owner_id)`
- `beacon_messages(project_id, owner_id)`
- `beacon_messages(sender_worker_id, owner_id)`
- `beacon_messages(recipient_worker_id, owner_id)`
- `beacon_events(mission_id, owner_id)`
- `beacon_events(project_id, owner_id)`
- `beacon_events(worker_id, owner_id)`
- `beacon_events(message_id, owner_id)`

These indexes are an integrity-maintenance and query-performance improvement as the tables grow. Check for equivalent indexes before creating them.

## Existing safeguards observed

- Composite foreign keys include `owner_id`, preventing cross-owner references between Beacon rows.
- Mission status transitions are restricted by `beacon_transition_allowed()`.
- A mission cannot enter `in_progress` without an assigned worker; a blocked mission requires a status note; completion requires a result summary.
- Handoff message bodies and JSON payloads are checked for credential-shaped content.
- Handoff messages reject content rewrites; delivery-state changes are constrained and adapter delivery is limited to `service_role`.
- Events are written through the trigger path; the internal event writer is not exposed to authenticated users.
- The worker roster is seeded idempotently through `beacon_ensure_workers()`.

## Verification limits

The database had no Beacon rows at the time of the audit, so cross-owner behavior and mission transitions were inspected through live catalog definitions and function bodies rather than exercised with production records. The application must add automated database integration tests in an isolated test database before the Beacon schema is considered release-ready.

## Change control

The repository contains `drizzle/migrations/` and the project rules in `AGENTS.md`. These schema findings are recorded here; the live database was left untouched. Apply corrections through the Lovable-managed schema workflow so the migration history and generated Supabase types remain consistent.
