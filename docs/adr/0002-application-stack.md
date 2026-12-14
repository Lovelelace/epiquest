# 0002 — Application stack and organizing code by feature

- Status: Proposed
- Date: 2026-11-23

## Context

ADR 0001 sets up a TypeScript monorepo with a shared rules engine. What remains is choosing the
tools for each application and how to organize the code, so that two developers can work in
parallel, feature by feature, without editing the same files.

Constraints from the brief: authoritative server, two views synchronized live (GM and
players), native mobile application on a single platform, rules data imported into the
database and replayable, WCAG 2.2 AA accessibility.

## Options considered

| Topic             | Options studied                                         |
| ----------------- | ------------------------------------------------------- |
| Server            | NestJS, Fastify, Express, Hono                          |
| Real time         | Socket.IO, native WebSocket (ws)                        |
| Database access   | Drizzle, Prisma, Kysely                                 |
| Database location | `packages/db`, inside `apps/server`, `apps/db`          |
| Web               | Next.js, Vite + React                                   |
| Next.js routing   | App Router, Pages Router                                |
| Web styling       | Tailwind CSS, CSS Modules                               |
| Mobile            | Expo (Android or iOS), React Native CLI                 |
| Mobile navigation | Expo Router, React Navigation                           |
| Tests             | Vitest + jest-expo, Jest everywhere, framework defaults |
| Code organization | By feature, by technical layer, hybrid                  |

## Decision

- **Server**: NestJS 12 (ESM). One NestJS module per feature.
- **Real time**: Socket.IO, through the official NestJS adapter.
- **Database**: PostgreSQL with Drizzle, in `apps/db` (schema, migrations, seed, SRD import).
  The schema is split into one file per feature, which limits conflicts between the two of us.
- **Web**: Next.js with the App Router and Tailwind CSS. Next.js contains no server logic
  (no route handlers, no server actions): all data goes through the NestJS API. The GM and
  player views are routes of the same application.
- **Mobile**: Expo with Expo Router, targeting Android.
- **Contracts**: `packages/schemas` package (zod), separate from the `packages/rules` engine.
- **Tests**: Vitest for the server, web, database and packages; jest-expo for mobile.
- **Organization**: in each application, one `src/features/<feature>/` folder per feature and
  a `src/shared/` folder for cross-cutting code.

## Consequences

- Each developer works in the folders of their features; conflicts are limited to
  `shared/`, root modules and contracts.
- `apps/server` imports `apps/db`, which rule ARCH-06 used to forbid: an exception is added to
  the rule, limited to this case.
- NestJS and Next.js each have a server layer: care must be taken to put no logic in
  Next.js, otherwise the server's authority would be bypassed.
- Expo Router treats every file in `src/app/` as a route: screens live in the features, and
  `src/app/` only contains re-exports.
- NestJS tests go through SWC (`unplugin-swc`) to keep the decorator metadata required for
  dependency injection.
- Building the APK in CI is still to be set up.
