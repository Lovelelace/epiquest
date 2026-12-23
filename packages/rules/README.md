# @epiquest/rules

Rules engine shared by the server, the web app and the mobile app. Pure functions only: no network, database, clock or randomness of its own; randomness is always injected (see `specs/01-architecture.md`, ARCH-08 to ARCH-10).

## Public API

Everything goes through `src/index.ts`.

- **Abilities**: `abilityModifier`, `proficiencyBonus`.
- **Character** (`src/character/`): `deriveStatistics(build)` computes every derived statistic of a character whose choices are already resolved against the SRD data (`CharacterBuild`). Each statistic also has its own function: `finalAbilityScores`, `abilityModifiers`, `savingThrows`, `skillModifiers`, `armorClass`, `hitPointMaximum`, `averageHitDieGain`, `spellSlots`, `spellcastingStatistics`, `carryingStatus`, `speed`.
- **Validation**: `validateCharacterChoices(choices, rules)` returns the list of errors (stable `code`, English `message`, field `path`); empty if the choices are valid. `CreationRules` describes what the class, species and background allow. The server applies it before saving (it is authoritative); the web wizard uses it to guide the player.

- **Dice** (`src/dice/`): `parseDiceExpression(text)` parses the notation (`2d6 + 3`, `(1d6 + 2) * 2`, `2d20kh1`, `4d6kh3`, `2d6ro2`…) and returns its tree, or throws a `DiceSyntaxError` with a stable `code` and the position of the error. `formatDiceExpression(tree)` gives its canonical form. `rollDice(text, rollDie)` makes a full roll and returns the total, the detail of each die and a readable text (`2d6 [3, 5] + 3 = 11`). `diceProbabilities(tree)` computes, without rolling any dice, the minimum, the maximum, the mean, the probability of each result and the probability of failure (division by zero); beyond a computation budget, the result comes from a simulation (`exact: false`). `probabilityAtLeast(probabilities, value)` gives the chance of reaching a value or more (hitting an AC, succeeding against a DC). A die roll is the `RollDie` type, always injected: `createSeededRandom(seed)` and `createSequenceRandom(values)` provide predictable rolls for tests; the server provides the secure roll. The notation, the grammar and the error codes are described in [docs/technical/dice.md](../../docs/technical/dice.md).

- **Dice palette** (`src/dice/palette.ts`): choosing dice on the web or on the phone. `buildExpression(pool, bonus, mode)` writes the roll, `canAddDie` and `canUseAdvantage` set its limits, `physicalKinds` and `physicalResults` give the dice to show and what each one shows, `paletteSetupFor(expression)` rebuilds the palette of a past roll. `formatChance` writes a probability.

- **Dice shapes** (`src/dice/polyhedra.ts`): vertices, faces and numbers of the 3D dice of the web and mobile trays, which face is on top (`upward`), and how to number a die (`labelsShowing`) or turn it (`rotationsShowing`) so that a motion ends on the rolled value.

- **Map** (`src/map/`): walls on the edges of the cells of a square grid (ADR 0004). `wallOnSide(cell, side)` gives the wall on one side of a cell in its unique form, `isInteriorWall(wall, size)` rejects walls on the border, `cellsAlongWall(wall)` gives the two cells it separates, `isMoveBlocked(walls, size, from, to)` tells whether walls prevent a move (a step to a neighboring cell through a wall, or no path at all for a longer move). A wall can carry a door (`door: { isOpen }`): `isOpenDoor(wall)` tells whether it is open, and an open door stops neither movement nor sight. **Line of sight** (ADR 0006): `hasLineOfSight(walls, size, from, to)` tells whether the segment between two cell centers crosses no wall, `visibleCells(walls, size, viewer)` lists every cell a viewer sees; the cost is measured in [docs/measurements/line-of-sight.md](../../docs/measurements/line-of-sight.md) (`pnpm --filter @epiquest/server measure:line-of-sight`).

The server translates the SRD data from the database into `ClassData`, `SpeciesData` and `ArmorData` before calling the engine. The engine does not know about the database.

## Rules applied

| Statistic            | Rule                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| Armor Class          | Best base formula (unarmored, armor, Unarmored Defense), then shield +2 and bonuses                    |
| Armor                | Light: full Dex. Medium: capped Dex. Heavy: Dex ignored, -10 feet without the required Strength        |
| Hit points           | Maximum die at level 1, then roll or average (`d/2 + 1`), + Con and species bonus at each level        |
| Spell slots          | Full caster table; half caster at `ceil(level / 2)` from level 2; Pact Magic handled separately        |
| Encumbrance          | Variant rule: > 5 × Str encumbered (-10), > 10 × Str heavily (-20), > 15 × Str speed reduced to 5 feet |
| Spell save DC/attack | 8 + proficiency + modifier, and proficiency + modifier                                                 |

## Tests

```sh
pnpm --filter @epiquest/rules test
```
