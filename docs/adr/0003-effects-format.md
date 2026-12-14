# 0003 — Game effects format

- Status: Proposed
- Date: 2026-11-23

## Context

The rules engine must apply spells, features and monster attacks without case-by-case code
(rule DATA-18). What they do must therefore be described as structured data, read by the
engine (`packages/rules`), the server and the clients, and validated on arrival (DATA-05).

The SRD only provides text, plus a few partial fields (spell damage, DC). Structured data
comes from two sources: hand-written annotations for the demo (#15) and an automatic
conversion of monster attacks (#16).

## Options considered

1. **List of typed effects** (discriminated union on `type`), with two levels: a resolution
   (attack, saving throw) and its consequences (damage, healing, condition, modifier).
2. **Recursive effect tree**: any effect can contain others (an attack inside a saving throw,
   conditions, loops).
3. **Small scripting language** interpreted by the engine.
4. **Reuse the source's fields** (`damage`, `dc`, `area_of_effect` from 5e-database).

## Decision

Option 1, described in zod in `@epiquest/schemas` (`src/effects.ts`):

- `ActionEffects`: what happens when the element is used. Activation (`action`,
  `bonus_action`, `reaction`), range in feet or `self`/`touch`, optional area,
  concentration, and an ordered list of effects.
- Resolution effects: `attack` (attack type, including melee or ranged thrown weapon, fixed
  bonus or the caster's, reach or range, `onHit`, `onMiss`) and `saving_throw` (ability, fixed
  DC or the caster's, `onFail`, `onSuccess`, `halfDamageOnSuccess`).
- Consequences: `damage` (dice, damage type, dice per slot level), `healing`,
  `apply_condition` (SRD condition, duration, repeated saving throw) and `modifier` (target,
  fixed or dice value, duration).
- Dice are written in the dice engine's notation (`2d6 + 3`), as a string: the engine parses
  them at roll time. Until the parser exists (#18), a regular expression validates the
  subset used by the SRD (`NdX`, constants, `+` and `-`). _Update: the parser exists;
  `diceNotationSchema` now validates with it, and therefore with the engine's full notation._
- A missing bonus or DC means "the caster's": the same annotation works for every
  character, whatever their level.

Option 2 makes validation, computation and display harder for little gain: the vast majority
of SRD spells and attacks fit in one resolution followed by consequences. Option 3 requires
writing and securing an interpreter. Option 4 is incomplete (no conditions, no monster
attacks) and would tie us to a third-party project's format.

## Consequences

- The format is shared: the server validates annotations on import, the engine applies them,
  the clients display them (damage preview, DC) without duplicating types.
- An entry without an annotation remains usable: the GM applies the text by hand.
- Known limitations, resolved by the GM or by a format change (new ADR):
  - no effects nested more than two levels deep, and no conditionals ("if the target is
    undead");
  - no delayed damage (Acid Arrow: the "end of its next turn" part is not described);
  - no cantrip scaling with character level;
  - no choices left to the caster (damage type of their choice, number of targets);
  - modifiers only cover AC, attack rolls, damage rolls, saving throws, ability checks and
    speed.
- Adding an effect type is a shared schema change: dedicated PR (DATA-03), tested example
  (DATA-19), and this document updated.
