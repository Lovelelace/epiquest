# @epiquest/schemas

Data contracts shared by the server, the web app and the mobile app (rules DATA-01 to DATA-04).
Each schema is written with [zod](https://zod.dev); TypeScript types are inferred from them with
`z.infer`, never rewritten by hand.

## Organization

- One file per domain: `src/<feature>.ts` (for example `src/characters.ts`), with its tests
  `src/<feature>.test.ts`.
- Everything public is re-exported by `src/index.ts`. Other packages and apps only import
  `@epiquest/schemas`.
- `src/table-text/`: the game table's wording (labels, areas, combat, announcements for screen
  readers), pure functions shared by the web and the mobile app.
- `src/table-movement.ts`: where a player's token may walk, from the view they receive.
- A schema change goes through a dedicated PR (DATA-03).

## Effects format

`actionEffectsSchema` describes what a spell, a feature or an attack does when used. Choices and
limits: [ADR 0003](../../docs/adr/0003-effects-format.md). Tested examples:
`src/fixtures/effects.ts`.

```ts
// Fireball: Dexterity saving throw, 8d6 fire (+1d6 per slot level), half on a success.
const fireball: ActionEffectsInput = {
  activation: "action",
  range: 150,
  area: { shape: "sphere", size: 20 },
  effects: [
    {
      type: "saving_throw",
      ability: "dex",
      onFail: [{ type: "damage", dice: "8d6", damageType: "fire", perSlotLevel: "1d6" }],
      halfDamageOnSuccess: true,
    },
  ],
};
```

| Effect            | Role                                                              |
| ----------------- | ----------------------------------------------------------------- |
| `attack`          | Attack roll; `onHit` and `onMiss` list the consequences           |
| `saving_throw`    | Forced saving throw; `onFail`, `onSuccess`, `halfDamageOnSuccess` |
| `damage`          | Damage in dice, damage type, dice per slot level                  |
| `healing`         | Healing in dice, optional ability modifier                        |
| `apply_condition` | Applies an SRD condition, with duration and repeated saving throw |
| `modifier`        | Bonus or penalty (AC, attack, damage, saving throw, check, speed) |

Dice are written in the dice engine notation (`diceNotationSchema`: `2d6 + 3`, `2d20kh1`…),
validated by the engine's own parser (`parseDiceExpression`).

## Commands

```bash
pnpm --filter @epiquest/schemas test         # tests
pnpm --filter @epiquest/schemas build        # compiles to dist/
```
