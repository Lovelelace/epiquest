# Dice engine — notation

This page describes the dice notation accepted by the product and how it is parsed.
The code lives in `packages/rules/src/dice/`. These are pure functions, with no randomness or
network access, used by the server, the web app and mobile.

Current state: **notation parsing** (parser), **roll evaluation**, **keep** (`kh`, `kl`) and
**reroll once** (`ro`) modifiers, and **probabilities** for every expression.

## Accepted notation

| Example         | Meaning                                                    |
| --------------- | ---------------------------------------------------------- |
| `2d6`           | 2 six-sided dice                                           |
| `d20`           | 1 twenty-sided die (the number of dice defaults to 1)      |
| `1d20 + 5`      | 1 twenty-sided die, plus 5                                 |
| `1d8 + 1d6 - 2` | several dice groups in the same expression                 |
| `4d6 * 100`     | multiplication                                             |
| `1d6 / 2`       | division                                                   |
| `(1d6 + 2) * 2` | parentheses                                                |
| `-1d4`          | unary minus                                                |
| `2d20kh1`       | roll 2d20, keep the highest (advantage)                    |
| `2d20kl1`       | roll 2d20, keep the lowest (disadvantage)                  |
| `4d6kh3`        | roll 4d6, keep the highest 3 (ability scores)              |
| `2d20kh`        | without a number, a single die is kept: `2d20kh1`          |
| `2d6ro2`        | reroll once each die that shows 1 or 2 (two-handed weapon) |
| `1d20ro1`       | reroll a 1 once (Lucky trait); `1d20ro` means `1d20ro1`    |
| `2d20ro1kh1`    | reroll 1s, then keep the highest (advantage with Lucky)    |

Input tolerance: whitespace (including tabs and non-breaking spaces) is ignored, and uppercase
letters count as lowercase (`D`, `KH`, `KL`, `RO`).

There is no "drop" modifier (`dh`, `dl`): `4d6kh3` can only be written one way. The `k`
shorthand on its own is not accepted, so that it is always clear whether the highest or the
lowest dice are kept. Advantage and disadvantage have no keyword in the notation: the interface
offers a button that turns `1d20` into `2d20kh1` or `2d20kl1`.

There are no exploding dice and no repeated rerolls: no 5th edition rule uses them. `ro`
rerolls **only once**, and the new value is kept even if it is just as low.

## Grammar

From lowest to highest precedence:

```text
expression = term { ("+" | "-") term }
term       = signed { ("*" | "/") signed }
signed     = [ "-" ] primary
primary    = dice | number | "(" expression ")"
dice       = [ number ] "d" number [ reroll ] [ keep ]
reroll     = "ro" [ number ]
keep       = ("kh" | "kl") [ number ]
number     = digit { digit }
```

- `*` and `/` take precedence over `+` and `-`: `1 + 2 * 3` means `1 + (2 * 3)`.
- Operations of the same precedence are read from left to right: `10 - 2 - 3` means
  `(10 - 2) - 3`.
- Unary minus is only accepted **at the start of an expression or right after `(`**. `1d6--2`
  and `2*-1` are rejected, so that a typo cannot silently change the result. For a negative
  value elsewhere, write `2 * (-1)`.
- There is no unary plus: `+3` is rejected.
- `kh` and `kl` only apply to a dice group, right after it: `(2d20)kh1` and `3kh1` are
  rejected. At least 1 die is kept, and at most as many as are rolled.
- `ro` is written before `kh` or `kl`, in the order things happen: reroll, then keep
  (`2d20ro1kh1`). The reroll value goes from 1 to the number of sides minus 1: `1d6ro6` would
  reroll every die.

## Limits

Defined in `packages/rules/src/dice/limits.ts`. They protect the server, which rolls the dice
for every game, against oversized rolls.

| Constant                | Value                    | Role                                  |
| ----------------------- | ------------------------ | ------------------------------------- |
| `DIE_SIZES`             | 4, 6, 8, 10, 12, 20, 100 | Allowed dice: only those of the game  |
| `MAX_DICE_PER_GROUP`    | 100                      | Maximum number of dice in a group     |
| `MAX_CONSTANT`          | 1,000                    | Largest constant (covers `4d6 * 100`) |
| `MAX_EXPRESSION_LENGTH` | 200                      | Maximum input length                  |

## How it works

Parsing happens in two steps:

1. **Tokenizer** (`tokenizer.ts`, internal to the package): splits the text into tokens (number,
   `d`, operators, parentheses), each with its position. It rejects unknown characters.
2. **Parser** (`parser.ts`): a hand-written recursive descent parser, with one method per
   grammar rule. It builds the abstract syntax tree (AST) and checks the limits.

### Syntax tree

| Node     | Fields                                                                                                                                                                              | Example      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `dice`   | `count`, `sides`, `reroll` (absent without a reroll; otherwise `threshold` and `span`), `keep` (absent without a modifier; otherwise `mode` "highest" or "lowest", `count`, `span`) | `2d20ro1kh1` |
| `number` | `value`                                                                                                                                                                             | `3`          |
| `binary` | `operator` (+ - \* /), `left`, `right`                                                                                                                                              | `1d6 + 3`    |
| `negate` | `operand`                                                                                                                                                                           | `-1d4`       |

Each node carries a `span`: its position in the input text, in the form `{ start, end }`
(start inclusive, end exclusive, 0-based). The position of a parenthesized subexpression
includes its parentheses.

### Public functions

Exported by `@epiquest/rules`:

- `parseDiceExpression(text)`: returns the tree, or throws a `DiceSyntaxError`.
- `rollDice(text, rollDie)`: parses, rolls and formats a roll in one go.
- `evaluateDiceExpression(tree, rollDie)`: see the "Evaluation" section.
- `formatDiceExpression(tree)`: returns the canonical form of the expression, the one that is
  stored and displayed. `2D6+3` becomes `2d6 + 3`, `d20` becomes `1d20`, and only the necessary
  parentheses are kept. Parsing the canonical form again gives the same tree.

## Errors

Every input error is a `DiceSyntaxError` with:

- `code`: a stable code, which the interface can use to build its own message;
- `message`: an English message, used by default and in logs;
- `span`: the part of the text at fault (0-based positions), to highlight it;
- `details`: the values useful for the message. Positions in it are 1-based, as in the
  messages.

| Code                            | Case                                           | Example          | `details`                               |
| ------------------------------- | ---------------------------------------------- | ---------------- | --------------------------------------- |
| `EMPTY_EXPRESSION`              | Empty input or whitespace only                 | `""`             | —                                       |
| `EXPRESSION_TOO_LONG`           | More than 200 characters                       | —                | `length`, `max`                         |
| `UNEXPECTED_CHARACTER`          | Unknown character                              | `1d6#`           | `character`, `position`                 |
| `UNEXPECTED_TOKEN`              | Misplaced element (two values, two operators…) | `1d6 3`          | `token`, `position`                     |
| `UNEXPECTED_END`                | Incomplete expression                          | `1d6+`           | `after`                                 |
| `MISSING_CLOSING_PARENTHESIS`   | Parenthesis opened but never closed            | `(1d6`           | `position` (of the opening parenthesis) |
| `UNMATCHED_CLOSING_PARENTHESIS` | Extra closing parenthesis                      | `1d6)`           | `position`                              |
| `MISSING_DIE_SIZE`              | `d` without a number of sides                  | `3d`             | `position`                              |
| `INVALID_DIE_SIZE`              | Die that does not exist in the game            | `2d7`            | `sides`, `allowed`, `position`          |
| `INVALID_DICE_COUNT`            | Zero dice                                      | `0d6`            | `count`, `position`                     |
| `TOO_MANY_DICE`                 | More than 100 dice in a group                  | `101d6`          | `count`, `max`                          |
| `NUMBER_TOO_LARGE`              | Constant greater than 1,000                    | `1d6+1001`       | `value`, `max`                          |
| `INVALID_MODIFIER`              | `k` without `h` or `l`, or `r` without `o`     | `4d6k3`, `2d6r2` | `modifier`, `position`                  |
| `INVALID_KEEP_COUNT`            | Keeping 0 dice, or more dice than are rolled   | `2d6kh3`         | `keep`, `dice`, `position`              |
| `INVALID_REROLL_THRESHOLD`      | Reroll value outside 1 to sides minus 1        | `1d6ro6`         | `threshold`, `sides`, `position`        |

Example message: for `2d7`, "There is no 7-sided die (position 3). Allowed dice: d4, d6, d8,
d10, d12, d20, d100."

Division by zero is not a syntax error: it is handled during evaluation (see below).

## Evaluation

`evaluateDiceExpression(tree, rollDie)` rolls the dice of an already parsed tree and computes
the total.

- **Injected roll**: `rollDie` is a `(sides) => value` function (`RollDie` type). The server
  provides a secure roll (`crypto.randomInt`, rule SEC-02); tests use
  `createSequenceRandom([3, 5])` (scripted values) or `createSeededRandom(seed)` (predictable
  sequence). A value impossible for the die (a 7 on a d6) throws a `RangeError`.
- **Dice order**: dice are rolled in text order, from left to right, even when operator
  precedence differs (in `1d4 + 1d6 * 2`, the d4 is rolled first).
- **Reroll once** (`ro`): a die whose value is less than or equal to the threshold is rerolled
  immediately, only once. The new value replaces the old one, even if it is just as low.
- **Keep dice** (`kh`, `kl`): after rerolls, all dice are rolled, but only the N highest or
  lowest count in the group's subtotal. On equal values, the die rolled first is kept first.
- **Division**: rounded down, as in the game. `7 / 2` is 3, `-7 / 2` is -4.
- **Division by zero**: `DIVISION_BY_ZERO` error at roll time, whether the divisor is a constant
  (`1d6 / 0`) or depends on the dice (`10 / (1d4 - 1)` when the d4 shows 1).

The result (`DiceEvaluation`) contains:

| Field    | Content                                                                                                                                                                                                                                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `total`  | Roll result                                                                                                                                                                                                                                                                                                       |
| `groups` | One element per dice group, in text order: `count`, `sides`, `rolls` (final value of each die, in roll order), `rerolledFrom` (for each die, its first value if it was rerolled, otherwise `null`), `kept` (for each die, whether it counts), `subtotal` (sum of the kept dice) and `span` (position in the text) |

### Full roll

`rollDice(text, rollDie)` chains parsing, evaluation and formatting. It is the function to use
to roll an expression entered by a player or by the GM. It returns:

| Field        | Content                                                     |
| ------------ | ----------------------------------------------------------- |
| `expression` | Canonical form of the expression: `2D6+3` becomes `2d6 + 3` |
| `total`      | Roll result                                                 |
| `groups`     | Detail of each dice group (see above)                       |
| `detail`     | Readable text for the history: `2d6 [3, 5] + 3 = 11`        |

In the detail text, the values of each group are written in square brackets right after it, with
the same parentheses as the canonical form: `(1d6 [5] + 2) * 2 = 14`. Dice discarded by `kh` or
`kl` are written in parentheses, in roll order: `4d6kh3 [6, (1), 5, 4] = 15`. A rerolled die is
written with its first value, an arrow and its final value: `2d6ro2 [1→5, 4] = 9`, or
`2d20ro1kh1 [12, (1→3)] = 12` when it is also discarded. The interface can also flag them from
`groups[].kept`, for example by striking them through, with a "discarded" label for screen
readers.

It throws a `DiceSyntaxError` if the input is invalid, and a `DiceEvaluationError` if the roll is
impossible.

### Evaluation error

An error during the roll is a `DiceEvaluationError`, with the same fields as a
`DiceSyntaxError` (`code`, `message`, `span`, `details`).

| Code               | Case                        | Example   | `details`             |
| ------------------ | --------------------------- | --------- | --------------------- |
| `DIVISION_BY_ZERO` | A divisor is 0 at roll time | `1d6 / 0` | `divisor`, `position` |

Example message: "Division by zero: the divisor "0" is 0 (position 5)."

## Probabilities

`diceProbabilities(tree)` computes, without rolling any dice, what an expression can produce. The
web app and mobile can call it directly, without going through the server, for example to
display the chart of possible results before the roll.

| Field                | Content                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| `min`, `max`         | Smallest and largest possible result                                                                      |
| `mean`               | Mean of the successful rolls                                                                              |
| `distribution`       | Each possible result, from smallest to largest, with its probability among successful rolls (from 0 to 1) |
| `failureProbability` | Probability that the roll fails through division by zero (usually 0)                                      |
| `exact`              | `true` if the computation is exact, `false` if it comes from a simulation                                 |

### Exact computation

- **Sums**: the distribution of a dice group is obtained by convolution (doubling the number of
  dice at each step), and those of two subexpressions joined by `+` or `-` are combined the same
  way.
- **Reroll** (`ro`): a face less than or equal to the threshold only appears after a reroll
  (probability threshold / sides × 1 / sides); a face above it appears on the first roll or after
  a reroll. The rest of the computation is unchanged.
- **Kept dice** (`kh`, `kl`): dynamic programming over the faces, from best to worst. For each
  face, we count how many of the remaining dice land on it (binomial coefficient); the first dice
  encountered are the ones kept. As soon as the number of dice to keep is reached, the kept sum
  is known.
- **Multiplication and division**: each pair of possible values is combined, rounding down for
  division.
- **Division by zero**: pairs whose divisor is 0 are removed and count towards
  `failureProbability` (25% for `10 / (1d4 - 1)`). The distribution and mean cover the
  successful rolls. If a divisor is **always** 0 (`1d6 / 0`), no roll can succeed: the function
  throws `DIVISION_BY_ZERO`, like the roll itself.

The tests compare these computations with an enumeration of every possible roll, done by the
evaluator itself, on small expressions with modifiers, multiplications, divisions and divisions
by zero.

### Safeguard and simulation

The cost of each step is estimated **before** computing it. Beyond 50 million operations
(`DEFAULT_MAX_OPERATIONS`, about 200 ms), or if a distribution spans more than one million
values, the exact computation stops and a **simulation** takes over:

- from 10,000 to 100,000 rolls, for at most one million dice rolled in total;
- with a fixed seed: the same expression always gives the same result;
- `exact` is then `false`: the interface can display "about". `min` and `max` are the observed
  values, not necessarily the possible extremes.

Measured times:

| Expression                                         | Method     | Time            |
| -------------------------------------------------- | ---------- | --------------- |
| `2d6 + 5`, `4d6kh3`, `2d20ro1kh1`, `1d100 * 1d100` | exact      | less than 3 ms  |
| `100d6`, `100d6kh50`, `50d20kh25`                  | exact      | from 4 to 65 ms |
| `100d100`                                          | exact      | 145 ms          |
| `100d20kh50`, `50d100kh25`, `100d100kh50`          | simulation | 185 to 190 ms   |
| `100d100 + 100d100`, `(100d100) * (100d100)`       | simulation | 210 to 240 ms   |

The gap between simulation and exact computation is small: a mean of 772.09 versus 772.11 for
`100d20kh50`.

### Reaching a value

`probabilityAtLeast(probabilities, value)` gives the probability that a roll reaches a value or
more: chance to hit an armor class, to succeed on a saving throw against a DC.

| Roll                     | Value | Probability |
| ------------------------ | ----- | ----------- |
| `1d20`                   | 11    | 50%         |
| `1d20 + 5`               | 15    | 55%         |
| `2d20kh1` (advantage)    | 11    | 75%         |
| `2d20kl1` (disadvantage) | 11    | 25%         |

A roll that fails through division by zero never reaches the value: the result covers all rolls
(50% to get 5 or more on `10 / (1d4 - 1)`). If the probabilities come from a simulation
(`exact: false`), the result is an estimate.

### Precision limit

A probability below 10⁻³⁰⁸ cannot be represented in JavaScript: the corresponding result does not
appear in `distribution`. For an exact computation, `min` and `max` remain exact, because they
come from the bounds of the distribution (300 is possible on `100d20 + 100d20 + 100d20`, with a
probability of about 10⁻³⁹⁰), and products always combine the extreme values.

## Server

The server makes rolls with `POST /dice/rolls` (module `apps/server/src/features/dice/`). It rolls
the dice itself with `crypto.randomInt` and returns the result of `rollDice`: canonical
expression, total, groups and detail, plus the roll's identifier, label and date. Each roll is
stored in the `dice_rolls` table. The history is not yet tied to a campaign or a player. An
engine error is returned as `400`, with its code, its message and its position
(`details.span`). The routes are described in the server README.

`GET /dice/rolls` returns the history page by page, from newest to oldest:
`{ rolls, nextCursor }`, `limit` rolls per page (20 by default, 100 at most). For the next page,
pass `nextCursor` as `before`; it is `null` on the last page. The cursor is the identifier of the
last roll on the page. Rolls are sorted by date then by identifier, and resuming compares both in
the database: two rolls made at the same instant are neither skipped nor repeated, even down to
the microsecond (a JavaScript date stops at the millisecond). A cursor that is not an identifier
is rejected (`INVALID_INPUT`), and so is an unknown cursor (`UNKNOWN_CURSOR`).

### Game table

Table rolls (`table:roll` for the GM, `table:player-roll` for players) also go through the
engine, with the same secure server-side roll. They keep the same shape as free rolls
(canonical expression, dice groups, detail), plus their visibility: `public`, or `gm` for a
secret roll that is never sent to players. They stay in the table history (last 50 rolls), not
in `dice_rolls`: that table does not have a campaign or a visibility yet (#50), and a secret
roll would not be protected there.

In the GM view, the roll form is replaced by the 3D dice roller (`GmDiceRoller`): the same
palette and dice tray as `/dice`, plus the public or secret choice. Its roll function
(`rollAtTable`) sends `table:roll` over the table socket instead of `POST /dice/rolls`; the
acknowledgment carries the rolled result, which the dice tray then shows. A refusal from the
server is displayed with its message (`RollRefusedError`).

Players roll too, from the player view (`PlayerDiceRoller`, `rollAsPlayer`), with
`table:player-roll`: `{ campaignId, label, expression }`, without visibility, because a player
roll is always public. The player sees their dice roll on their dice tray; the GM and the other
players receive the result in the roll log, and an announcement for screen readers. Each table
roll carries its author (`author: { id, name }`), displayed in the log ("Player 1 ·
Initiative (1d20): 14"). The name comes from the campaign directory (`nameOf`); until accounts
exist (#50), the demo directory provides "GM", "Player 1" and "Player 2".

### Characters

Character rolls also go through the engine (`@epiquest/rules`):

- `rollCheck(rollDie, modifier, mode)` rolls `1d20`, `2d20kh1` (advantage) or `2d20kl1`
  (disadvantage), plus the modifier: checks, saving throws, skills, attacks, initiative.
- `rollDamage(rollDie, dice, modifier)` accepts the full notation (`1d8`, `2d6 + 1d4`…); damage
  does not go below 0, and the detail says so (`1d4 [1] - 3 = -2, damage reduced to 0`).
- `rollAbilityScore(rollDie)` rolls `4d6kh3` for character creation.
- `diceNotationSchema` (`@epiquest/schemas`), which validates the dice of SRD effects (damage,
  healing…), goes through `parseDiceExpression`: it accepts exactly what the engine can roll.

Character sheet rolls (`POST /characters/:id/rolls`, `character_rolls` table) have the same
format as the others: `expression`, `groups`, `detail`, `total`. The request accepts `mode`
(`normal`, `advantage`, `disadvantage`), rejected on damage (`INVALID_ROLL`). For a hidden roll,
the player receives an empty `groups` and `detail` and `total` set to `null`. Migration `0008`
deleted the rolls stored in the old format.

## Web

The `/dice` page (`apps/web/src/features/dice/`) is a 3D dice tray. You pick your dice from a
palette (d4, d6, d8, d10, d12, d20, d100), set a bonus from -30 to +30 and, with a single d20,
advantage or disadvantage. The "Roll the dice" button sends the composed expression
(`2d20kh1 + 1d6 + 3`, for example) to the server, and the dice roll on the tray while it
responds. The `DiceRoller` component receives the roll function as a prop, so it can be reused
in other views (the GM's, for example): it fills the frame the view gives it, and
`@/features/dice` also exports its building blocks (`DiceTray`, `DicePalette`, `RollResult`). The
`apps/web` README shows how to import them.

### Odds

Under the palette, the odds block shows what the composed roll can produce, updated with each
added die. The computation comes from `diceProbabilities` (`@epiquest/rules`), in a Web Worker
kept from one computation to the next (`odds/run-odds.ts`); without a Worker, it runs on the
page.

- Up to 40 possible totals, one bar per total; beyond that, a smoothed curve that goes through
  each point without overshooting (monotone interpolation: no bump, no value below zero).
- The "Reach at least" field (a target's AC, a saving throw DC) gives the chance of getting that
  value or more (`probabilityAtLeast`), announced to screen readers, and colors in gold the part
  of the chart that reaches it. An almost certain chance is written `> 99.9%`, never `100%`.
- On hover, a tooltip gives the probability of the total and that of getting at least that
  total.
- "Table of values" gives the same figures total by total, for keyboard and screen reader users.
  A roll too large for the exact computation is flagged as an estimate.

### History

The dice tray's "History" button opens a drawer on top of it, on the right. It lists the
server's rolls, from newest to oldest (label or expression, time, total), 20 at a time with
"Show more". The list is reloaded on each opening, and a roll made while the drawer is open is
added at the top. Clicking a roll shows its die-by-die detail and offers "Roll again": its dice,
bonus and advantage come back into the palette, and you roll with the usual button. The palette
can only rebuild a sum of dice and constants, plus advantage on a single d20
(`paletteSetupFor`); for a roll coming from another view (`ro` reroll, subtracted dice,
multiplication…), the button is grayed out and the drawer explains why.

The drawer receives focus when it opens; Escape or "Close" closes it and returns focus to the
"History" button. Other players' rolls do not arrive live: that will come with real time (5.3).
`DiceRoller` only shows the button if the view passes it `history` (the `/dice` page passes it
`getDiceRolls`).

### 3D dice tray

The dice tray is drawn with three.js and animated with the cannon-es physics engine. Both
libraries are only loaded on pages that display the dice tray.

The server decides the result (SEC-01). The dice tray only shows it:

1. The dice motion is computed ahead of time, in a Web Worker, while the server rolls the dice
   (`tray/simulate.ts`). If a die ends up tilted against another one or against an edge, the
   computation starts again with another throw, 8 times at most.
2. For each die, we look at which face ends up on top (the top vertex for a d4).
3. The die's numbering is rotated, through a rotation that leaves the die unchanged, so that this
   face carries the rolled value (`tray/polyhedra.ts`). The die stays a real die: each face
   carries a different number, and opposite faces keep their sum (7 for a d6, 21 for a d20).
4. The motion is played. When the dice stop, the detailed result is displayed and announced to
   screen readers. A d20 discarded by advantage turns gray.

### Sound effects

Each impact of a die can be heard, at the moment it is seen: on the felt, against the wooden
edge, or against another die. The simulation records impacts as they happen (frame, surface,
speed), and the scene plays them when the animation reaches their frame. A die that tips onto
another face hits the felt without leaving it: that impact counts too.

The sounds come from a recording of real dice, cut into 12 isolated impacts, laid end to end in
`apps/web/public/sons/des-chocs.wav` (one every 125 ms, 96 KB). Each surface has its own
impacts: the dullest for the felt, muffled by a low-pass filter as if by velvet; the medium ones
for the wood, as is; the brightest for dice-on-dice impacts, brightened and slightly
higher-pitched. The volume follows the impact speed, the playback rate varies slightly from one
impact to the next, and at most 4 impacts are played per frame. The file is loaded with the dice
tray; if it is missing, synthesized impacts (Web Audio API) replace it.

The "Sound effects" button mutes the sound; the setting is kept in the browser. The browser only
allows sound after a click on the page; without animation ("reduce motion"), no impact is
played. The source of the recording is credited in `NOTICE.md`.

A d100 rolls as two d10s: one for the tens (00 to 90), one for the units (0 to 9); "00" and "0"
make 100. The dice tray accepts 24 dice at most.

The dice tray is purely visual (`aria-hidden`): the palette, the button and the result are enough
for keyboard and screen reader users. With the "reduce motion" preference, the dice appear
directly in their final position. Without WebGL, the dice tray says so and the result is
displayed on its own.

## Tests

```bash
pnpm --filter @epiquest/rules test                                      # all tests of the package
pnpm --filter @epiquest/rules exec vitest run src/dice/parser.test.ts   # a single file
```

The tests cover each grammar rule, each error code with its position, round trips between
`parseDiceExpression` and `formatDiceExpression`, and comparisons between the probability
computation and an enumeration of every possible roll.

On the web side, `pnpm --filter @epiquest/web test` also checks that each die of the dice tray
can show each value on each face without duplicates, and that the simulation is reproducible
with the same seed.
