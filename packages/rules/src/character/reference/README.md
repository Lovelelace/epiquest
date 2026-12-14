# Reference characters

Four sheets calculated by hand, used as regression tests for the engine
(`reference-characters.test.ts`). Every value on the sheet is compared with the output of
`deriveStatistics`, at levels 1 and 5.

| File                            | Character                         | Features tested                             |
| ------------------------------- | --------------------------------- | ------------------------------------------- |
| `human-fighter.json`            | Human fighter, acolyte            | Heavy armor, shield, Defense fighting style |
| `high-elf-wizard.json`          | High elf wizard, acolyte          | Full caster (Int), no armor                 |
| `hill-dwarf-cleric.json`        | Hill dwarf cleric, acolyte        | Dwarven Toughness, medium armor and Dex -1  |
| `lightfoot-halfling-rogue.json` | Lightfoot halfling rogue, acolyte | Expertise, light armor                      |

HP beyond level 1 use the hit die average. Each character takes its level 4 Ability Score
Improvement on its primary ability.

## Format

```json
{
  "id": "human-fighter",
  "name": "Human fighter (acolyte)",
  "levels": {
    "1": { "build": {}, "handCalculation": ["…"], "expected": {} },
    "5": { "build": {}, "handCalculation": ["…"], "expected": {} }
  }
}
```

- `build`: engine input (`CharacterBuild`).
- `handCalculation`: the hand calculation, step by step, one line at a time.
- `expected`: the expected sheet (`DerivedStatistics`), compared in full.

Changing a sheet requires a review by the other team member (TEST-11): fix the hand calculation
first, then the expected value.
