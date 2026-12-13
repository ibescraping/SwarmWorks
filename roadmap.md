# Swarm Controller

- [x] Build User101's Swarm Controller operational dashboard.
- [x] Add authenticated node enrollment, heartbeat ingestion, and command delivery/results.
- [x] Add AI Gateway command drafting with explicit operator approval.
- [ ] Connect AI Studio provisioning and interactive terminal (blocked: exact platform API documentation).
- [ ] Verify available flows and record integration blockers honestly.

# BIG5 Beacon

- [x] Create owner-scoped project, worker, mission, message, and event tables in the Lovable-managed database.
- [x] Add owner-scoped row policies, composite owner foreign keys, constrained mission transitions, and append-only handoff/event behavior.
- [x] Implement the `/beacon` dashboard in `beacon/first-real-dashboard`: live project registry, idempotently seeded five-role roster, mission creation/cancellation, and recent event stream.
- [x] Add CI for production build, generated route types, strict TypeScript, ESLint, and unit tests.
- [x] Record a read-only audit of the live Beacon database in `docs/BEACON_DATABASE_AUDIT.md`.
- [ ] Correct table grants: remove unnecessary `TRUNCATE`, `REFERENCES`, and `TRIGGER` privileges from `anon` and `authenticated`, then verify effective grants.
- [ ] Narrow the secret matcher so ordinary 64-character SHA-256 evidence digests are not rejected.
- [ ] Add the twelve composite indexes for owner-scoped foreign-key columns after checking for equivalent indexes.
- [ ] Add automated database integration tests for cross-owner isolation, legal/illegal mission transitions, idempotency, append-only behavior, and secret filtering.
- [ ] Connect a documented, authenticated worker execution adapter before enabling automated mission assignment, inter-agent messaging, or delivery state changes.
- [ ] Verify AI Studio provisioning and PTY transport against the platform's supported API before implementing either integration.
- [ ] Connect this repository to Lovable Git Sync and verify the linked branch before treating GitHub changes as deployed to the Lovable project.
- [ ] Publish the Beacon UI only after the schema hardening and execution boundaries are verified.
