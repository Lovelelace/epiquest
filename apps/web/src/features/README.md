# Web features

One folder per feature (for example `characters/`), holding its components, hooks, API calls and
tests:

```text
features/<feature>/
├── components/     components specific to the feature
├── api.ts          calls to the NestJS API (contracts from @epiquest/schemas)
└── *.test.tsx      tests, next to the code they test
```

Next.js routes stay in `src/app/` and stay thin: a page imports its feature's components and
assembles them. The GM view and the player view are routes of this same app.

Rules:

- A feature does not import another feature's internal files (ARCH-14).
- Next.js only renders the interface: no route handler (`route.ts`), no server action, no business
  logic. All data goes through the NestJS API.
- What several features use (basic accessible components, API client) lives in `src/shared/`.
