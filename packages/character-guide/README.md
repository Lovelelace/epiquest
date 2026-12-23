# @epiquest/character-guide

Help for creating a character, shared by the web app and the mobile app so that both give the
same advice and check the same steps. Pure functions and texts: no request, no interface.

It is not in `@epiquest/rules` because it is advice, not a 5e rule, and because it reads the
drafts and options of `@epiquest/schemas`, which already depends on the rules.

## Public API

Everything goes through `src/index.ts`.

- **Steps**: `CREATION_STEPS` (order, name, what is `missing`), `firstIncompleteStep`,
  `STEP_GUIDES` (why a step matters, tips for new players), `reviewRows` (every choice, for the
  summary).
- **Classes**: `classGuide(slug)`, `DIFFICULTY_NAMES`.
- **Advice**: `adviceFor(step, draft, options)` gives the strongest choice, its reasons and the
  updates that apply it.
- **Ready-made characters**: `CHARACTER_PRESETS`, `applyPreset(api, draftId, preset)`,
  `applyBuild(api, draftId, build)`. The app passes its own API calls (`DraftApi`).
- **Ability scores**: `isValidAssignment`, `pointsLeft`, `remainingValues`…
- **Dependent choices**: `choicesClearedBy` before a change, `clearedChoices` after it.
- **Statistics**: `mainStatistics` (label and value), `signed`.
- **SRD details**: `detailFacts`, `subspecies`.

The server stays authoritative: these checks guide the player, `POST /character-drafts/:id/character`
decides.

## Tests

```bash
pnpm --filter @epiquest/character-guide test
```
