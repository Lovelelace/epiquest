# Mobile features

One folder per feature (for example `characters/`), which holds its screens, components, API
calls and tests:

```text
features/<feature>/
├── screens/        feature screens
├── components/     components specific to the feature
├── api.ts          NestJS API calls (contracts from @epiquest/schemas)
└── *.test.tsx      tests, next to the code under test
```

Expo Router routes stay in `src/app/` and only contain a re-export of the feature's screen, for
example:

```tsx
// src/app/characters/[id].tsx
export { default } from "../../features/characters/screens/CharacterSheetScreen";
```

Expo Router treats **every file** in `src/app/` as a route: do not put tests, components or
utilities there.

Rules:

- A feature does not import another feature's internal files (ARCH-14).
- Rules calculations come from `@epiquest/rules`, the same engine as the web app.
- Anything used by several features lives in `src/shared/`.
