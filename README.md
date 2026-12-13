# BIG5 Beacon — Lovable Development Control Plane

This is a source snapshot of the existing Lovable project, imported from its committed source state.

## Project provenance

- Lovable project: BIG5 Beacon — Lovable Development Control Plane
- Lovable project ID: `8f50540a-ed09-4c55-acd5-e67ff7104de0`
- Imported Lovable commit: `24bf2d6fba4623b4658809024e18cada918889d4`
- Supabase project reference from the checked-in config: `upciglxdtghufmmfsqvi`
- Imported into: `ibescraping/SwarmWorks`

## Important Git integration boundary

This repository is a source mirror and working copy. Lovable Git Sync creates a new repository when a project is connected; it does not attach an existing repository such as this one. This repo is therefore **not represented as a live Lovable Git Sync connection**.

To enable Lovable-managed two-way sync, connect GitHub from the Lovable editor and let Lovable create its own linked repository. Changes here can be transferred to that repository after the connection is established.

## Development

The project uses Bun, TanStack Start, React, TypeScript, Supabase and the Lovable AI Gateway.

```sh
bun install
bun run dev
```

Available scripts are defined in `package.json`, including `build`, `lint` and `test`.

## Secrets and excluded assets

- Environment files (including `.env`) are excluded from this import. Configure required values through Lovable-managed Secrets or a local, untracked environment file.
- The binary `public/favicon.ico` was excluded from this Git API source import.
- Never commit Supabase service-role keys, AI provider keys, OAuth credentials, node bearer tokens or other secrets.

## Project rules

Read `AGENTS.md` before making changes. In particular, Lovable manages database migrations and generated project files. Do not manually edit `drizzle/` migrations or generated Supabase types.
