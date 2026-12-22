# 01 — Architecture

## Repository layout

- **ARCH-01** — The repository MUST remain a monorepo organized into two families:
  - `apps/`: things that run (server, web, mobile). An app assembles packages and handles inputs/outputs.
  - `packages/`: reusable logic, shared between several apps.
- **ARCH-02** — A new folder at the root of `apps/` or `packages/` MUST NOT be created without an issue approved by both members.
- **ARCH-03** — Each package MUST have a short `README.md`: role, public API, how to run its tests.

## Dependency direction

- **ARCH-04** — Dependencies always go in the same direction: `apps/*` → `packages/*`. A package MUST NEVER import an app.
- **ARCH-05** — Circular dependencies between packages are forbidden.
- **ARCH-06** — An app MUST NOT import code from another app. Whatever needs to be shared moves down into a package.
  - **Exception**: `apps/db` (Drizzle schema, migrations, seed, SRD import) MAY be imported by `apps/server`, and only by it. See ADR 0002.
- **ARCH-07** — A package only exposes what its entry point (`index.ts`) exports. You MUST NOT import an internal file of another package (`@epiquest/x/src/...`).

## Pure logic, effects at the edges

- **ARCH-08** — Business logic (calculations, rules, validations) MUST be written as **pure functions**: same inputs, same output, with no network, database, clock, randomness or global state.
- **ARCH-09** — Business logic packages MUST NOT import platform-specific APIs (Node, browser, React Native) or data access (ORM, fetch). An ESLint `no-restricted-imports` rule checks this.
- **ARCH-10** — Anything impure (randomness, date, data access) MUST be **injected as a parameter** (for example a `random` function), so it can be replaced in tests.
- **ARCH-11** — Inputs/outputs (HTTP, WebSocket, database, files) live in the apps, in thin layers: they validate, call the logic, persist, respond.

## Authoritative server

- **ARCH-12** — Every decision that affects the game (roll result, applying an action, state change) MUST be made by the server. The client proposes, the server decides.
- **ARCH-13** — The client MAY compute ahead of time for display purposes (preview, probabilities), but the authoritative result is always the one returned by the server.

## Coupling between features

- **ARCH-14** — Two features communicate through an **explicit interface** (exported function, shared type, event), never by reading the other's tables or internal state.
- **ARCH-15** — Each folder has an owner declared in `.github/CODEOWNERS`.
- **ARCH-16** — A feature that depends on a module that is not ready yet SHOULD move forward with a fake implementation of its interface, rather than wait.

## Structural decisions

- **ARCH-17** — Any decision that is hard to undo (new major dependency, new service, stack change, shared data format) MUST be recorded in an ADR before being implemented.

## Shared interface components (web)

- **ARCH-18** — The web app's visual style (colors, fonts, spacing, radii, shadows) is defined once, as design tokens in `apps/web/src/app/globals.css` (Tailwind `@theme`). Pages and features MUST use these tokens and MUST NOT hard-code a color or a font.
- **ARCH-19** — Common interface elements (button, link styled as a button, card, badge, text field, select, checkbox, dialog, alert, page header) live in `apps/web/src/shared/components/`, which exports them from its `index.ts`. A page or feature that is created or restyled MUST use these components instead of rebuilding the element with its own classes; a missing variant is added to the shared component, not copied into the page.
- **ARCH-20** — Each shared component meets the accessibility rules (07-accessibility.md) on its own: visible focus, contrast, labels, keyboard use. It has a test, and a page that uses it does not need to test those points again.
- **ARCH-21** — The graphic redesign is progressive: a page moves to the shared components and tokens when it is created or changed. Pages not migrated yet keep their current style until then.

## Shared interface components (mobile)

- **ARCH-22** — The mobile app is drawn with native components only: no web view. Its colors and fonts live in `apps/mobile/src/shared/theme/` and have the same values as the web tokens (a test checks it); its common elements live in `apps/mobile/src/shared/components/`. ARCH-18 to ARCH-20 apply to them in the same way.
