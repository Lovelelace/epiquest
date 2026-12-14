# Server features

One folder per feature (for example `characters/`), containing everything related to it:

```text
features/<feature>/
├── <feature>.module.ts        NestJS module, imported in app.module.ts
├── <feature>.controller.ts    HTTP routes
├── <feature>.gateway.ts       Socket.IO events (if needed)
├── <feature>.service.ts       orchestration: validation, engine calls, database access
└── *.test.ts                  tests, next to the code they test
```

Rules:

- A feature does not import another feature's internal files: it goes through the service that
  the other module exports (ARCH-14).
- The feature's tables are declared in `apps/db/src/schema/<feature>.ts`.
- The contracts exchanged with web and mobile live in `packages/schemas`.
- Rules calculations live in `packages/rules`, as pure functions.

What several features share (configuration, database, health, basic real time) lives in
`src/shared/`.
