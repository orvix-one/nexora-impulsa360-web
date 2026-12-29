# Architecture

## Overview

Vue SPA → `/api` (Express, one Vercel function in `gru1`) → Supabase. The API uses the service-role key, so it scopes access by hand. Roles: `administrador`, `lider`, `banco`. The mobile app writes to the same database.

## Layout

- `src/pages`, `src/components`, `src/lib`: the SPA (views, components, shared logic).
- `src/pages/MetricasPage.vue` + `src/pages/metricas/*Tab.vue` (Resumen, Equipos, Campo as child routes of `/metricas`); widgets in `src/components/metrics/`; all metrics logic in `src/lib/metrics/` (pure, tested); shared state and URL-synced filters in `useMetricas.js`.
- `src/lib/api.js`: the only HTTP client (`apiRequest`); `src/lib/authStore.js`: session + profile.
- `server/app.js`: composition root. It builds the dependencies (`server/dependencies.d.ts`), sets the guard of each route prefix and registers the modules; it holds no business logic. Environment variables are read in `server/config.js`.
- `server/<modulo>/`: one folder per domain module: `routes.js` (HTTP), `data.js` (queries) and `rules.js` (pure logic), only the ones it needs. Modules receive their dependencies as arguments, and `data.js` is private to its module.
- `server/*.js`: what several modules share (user, scope, photo storage) and modules still in a single file.
- `server/platform/`: domain-agnostic infrastructure (HTTP, auth guards, signed links, Supabase clients). It knows no tables and imports nothing from the domain modules.
- `shared/`: pure rules used by both the SPA and the API, without dependencies. It imports nothing from `src/` or `server/`.
- These boundaries, the privacy of `data.js`, and `src/` never importing `server/`, are enforced by `no-restricted-imports` in `eslint.config.js`.
- `api/index.js`: Vercel entry. `tests/`: `node:test`. `supabase/`: schema and migrations (with README).

## UI

- `src/ui/`: design system (Tailwind 4 + shadcn-vue, JavaScript, light theme only). Tokens in `theme.css`; add a component with `npx shadcn-vue@latest add <name>` and check it installs no unexpected package.
- New or rewritten screens use only `src/ui` and Tailwind classes. Nothing new goes into `src/style.css`, the legacy stylesheet kept in the `legacy` layer until every screen is migrated; it is deleted then.
- Legacy rules for bare `button` and checkboxes skip elements with `data-slot`, so every new component control needs one.
- Reference screen: `src/pages/EquiposPage.vue`.
- Lists: `PageHeader` holds the page actions (create is the primary button, export and refresh are `outline`), then `FilterBar`, `Table` and `EmptyState`. The last column is `RowActions`: a visible "Ver detalle" button when the record opens, a `⋯` menu for the rest. Rows are not clickable and have no hover colour.
- Tables never scroll sideways: group related values in one cell and hide secondary columns on narrow screens.
- Forms: a few plain fields go in a `Dialog`; long forms, list pickers and maps go in the side panel (`.detalle-*`).

## Practices

- Auth: `authenticate` (`/portal`, `/admin`) verifies the JWT locally with `auth.getClaims` and loads profile + roles in one query into `req.user`; `requireAdmin` guards `/admin`. Admin = `roles` includes `administrador`. No other auth scheme exists.
- Client: all calls go through `apiRequest`; the token comes from the auth store (set by `onAuthStateChange`). Profile loads once per user; token refreshes do not reload it.
- Portal data is read through a per-request scope that denies by default (`server/alcance.js`); activations never filter by profile `estado`.
- Lists are paginated on the server with filters in SQL. Only the detail endpoint signs photos and looks up emails.
- Order is always `created_at desc, id asc`.
- Select lists are static; no schema discovery at runtime. The schema is `supabase/migrations/20261029000000_baseline.sql` plus later migrations.
- Photos are served through HMAC evidence links; the service-role key never reaches the client. New photos live in Cloudflare R2 (`r2:` prefix in `foto_url`/`foto_cash_in`); a nightly cron (`server/mantenimiento/archivarFotos.js`) moves older ones out of the Supabase bucket.
- Pure logic lives in `src/lib`, `shared/` and each module's `rules.js`; route handlers are plain async functions (Express 5 forwards rejections to the error handler); HTTP tests run the real app against `tests/helpers/fakeSupabase.mjs`.
- Database changes need approval and go through `supabase/migrations/` (workflow in `supabase/README.md`). Never edit the schema in the SQL Editor.
- Deploy is a push to `main` (Vercel): run test, lint, typecheck and build first. `vercel.json` sets the security headers (CSP, frame, HSTS) for the SPA; the API sets its own.

## Naming

- Domain in Spanish: the terms of `supabase/MODELO.md` and the DB (`activacion`, `plaza`, `alcance`, `registrarRutasEventos`), so code, schema and business use the same words.
- Everything else in English: `server/platform/`, generic helpers, shared wiring types, and development tooling with its tests (`.claude/hooks/`). If it could be reused in another project unchanged, it is not domain.
- UI copy in Spanish; code comments, commits and technical docs in English.
- Rename only when creating a module or rewriting most of one, never for language alone.

## Progressive cleanup

Clean up as you go; never in a sweep. Do not reformat lines you did not change.

- **Touch a file:** add `// @ts-check` on line 1 to `.js` files in `src/lib` and `server` and keep `npm run typecheck` green. DB row types come from `supabase/database.types.ts` (`npm run gen:types`). Type the exported functions you change with JSDoc (`@param`, `@returns`, shared `@typedef`). Use `@ts-expect-error <reason>`, never `@ts-ignore`. If the file is too noisy, skip it and say so in the PR.
- **Refactor a file:** move logic out of `.vue` into a pure `src/lib/<feature>/*.js`; the SFC only wires state to components. Tests import those modules, never SFC source text.
- **Rewrite most of a file:** run `npx prettier --write <file>`. Templates: one element per line, components under ~200 lines, UI that repeats (cards, columns, filters) driven by a config array instead of repeated markup.
- Reference example: `src/lib/metrics/` and `src/components/metrics/` (config in `filtros.js`, `tarjetas.js`, `ranking.js`).
