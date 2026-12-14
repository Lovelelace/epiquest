# 0001 — TypeScript monorepo with a shared rules engine

- Status: Proposed
- Date: 2026-11-23

## Context

The product includes a server, a web client (GM and player views) and a mobile application.
The brief requires the mobile application to create characters "with the same rules engine
as the web", and the server to be authoritative over dice and combat.

## Options considered

1. TypeScript monorepo: Node server, React web, React Native mobile, shared engine.
2. Server and web in TypeScript, native mobile in Kotlin: engine to rewrite or to share through
   Kotlin Multiplatform.
3. Separate repositories per application.

## Decision

Option 1. The rules engine, the dice parser and line of sight live in the
`@epiquest/rules` package, in pure TypeScript, with no interface dependency. The repository is
managed with pnpm workspaces and Turborepo.

## Consequences

- A single implementation of the rules, tested once, used everywhere.
- A single command to run all tests (`pnpm test`).
- The team works in a single language, which makes cross-reviews easier.
- The mobile application depends on React Native: native rendering, compliant with the ban on
  wrapped websites, but to be justified in the technical documentation.
