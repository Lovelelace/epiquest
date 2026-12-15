# Changelog

All notable changes are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Condition effects on the game table: attacks and saving throws take advantage, disadvantage, automatic failures and critical hits from the SRD conditions, and say why; conditions can last a number of rounds, counted down at the end of the creature's turns.
- Save points of the game table (`table_snapshots`, migration 0011; `table:save-snapshot`, `table:list-snapshots`, `table:restore-snapshot`, `table:delete-snapshot`): the GM saves the table under a name and brings it back for everyone later, after a confirmation; up to 20 per campaign.
- A campaign without a table gets one at its first connection: an empty 20 × 15 map under fog, saved like the others, so new campaigns can be played without the demo data.
- Game tables are saved in the database (`table_states`, migration 0010): loaded when the API starts, each change written in the background (a burst of changes makes one write, a late write never replaces a newer revision, failed writes are retried), everything flushed when the API stops.
- Health bars on table tokens: green, amber or red by the share of hit points left, and a crossed-out grey token at 0; exact for the GM and for player characters, from the approximate status for creatures on the players' side.
- Journal on the game table (`table:save-handout`, `table:remove-handout`): the GM writes entries (notes, letters, places) and shares or takes them back; players read the shared ones in a Journal tab and hear new ones announced. Entries not shared never reach the players' room.
- Character tokens write their hit points back: damage and healing taken at the table go to the character sheet as character life actions, in its history, one write after another; a failed write is logged without stopping the table.
- Pings on the game table (`table:ping`, `table:pinged`): Shift+click, or a keyboard form, makes a ring pulse on a cell for three seconds on every screen, with the name of who pointed; pings are never stored, limited to two a second per connection, and read out to screen readers.
- Group saving throws on the game table (`table:save`): tokens carry their saving throw bonuses (from the character sheet, the SRD stat block or the demo data); the GM picks the targets by hand or from an area of effect, the ability, the DC and the damage; the server rolls each save and the damage once for all, full on a failure and half or none on a success, applies it, and logs every roll (secret for hidden tokens).
- Areas of effect on the game table (`table:place-template`, `table:remove-template`, `areaCells` in the rules): the GM prepares a sphere, cone, cube or line with the "Area" map tool or keyboard fields, previews it with the tokens inside, and draws it for the table or for the GM only; players see it on the map, listed with who is inside, and announced.
- Table chat (`table:chat`): the "Rolls" tab becomes "Chat", with a message box and one log of messages and rolls; players write to the whole table or whisper to the GM (never sent to the players' room), the GM can speak as a token, and players' screen readers read new messages.
- Conditions on table tokens (`table:set-condition`): the GM checks the SRD conditions of a token from the Tokens or Combat tab; the map shows a badge, the token tables and the players' combat order list them, and players' screen readers announce each change.
- Characters and attacks on the game table (`table:add-character`, `table:attack`): the GM pastes a character sheet link to put the character on the map with the sheet's hit points, Armor Class, initiative and attacks (read by the server); any token with attacks (characters, bestiary monsters, demo creatures) attacks another from the Combat tab, with the attack rolled against the target's Armor Class (natural 20 critical with doubled dice, natural 1 miss), advantage or disadvantage, and the damage applied to the target; both rolls are logged, secret when a hidden token takes part.
- Drag and drop of tokens on the game table (GM): drop a token on another cell to move it, with the same wall checks as the keyboard moves and the reason shown when a move is refused.
- Ruler on the game table: click two cells (GM: "Measure" tool; players: any click on the map) to see the distance in cells, feet and metres, drawn on the map and announced; also from the keyboard. Each measure stays on its own screen.
- Rules tab on the game table, for the GM and the players: search SRD spells, items and conditions and read them without leaving the game; the focus moves to the opened entry and back to its result.
- Encounters page (`/encounters`): prepare groups of SRD monsters, rated Low, Moderate, High or Above high for the party with the SRD 5.2 XP budgets (CC-BY-4.0); encounters are kept in the browser and placed on the game table in one click from the "Bestiary" tab, straight into the combat.
- Bestiary on the game table ("Bestiary" tab and "Place" map tool, `table:add-tokens` and `table:remove-token`): the GM finds an SRD monster and places numbered tokens of it, hidden by default, with its hit points and initiative bonus, optionally straight into the combat; its stat block opens from the combat tab; any token can be removed from the map.
- Combat on the game table ("Combat" tab, `table:combat` and `table:roll-initiative`): tokens join the combat, the server rolls initiative (secret for hidden tokens), turns and rounds pass with defeated creatures skipped, damage and healing in one click; the acting token is ringed on the map and players follow the turn order live, without hidden combatants.
- Game table layout: the map fills the screen in the middle, a tool rail on the left (GM: "Fog" or "Walls" for a click on the map), and a panel on the right with keyboard-friendly tabs (Rolls, Tokens, and Map for the GM) that can be hidden. On a table, the main menu shrinks to a slim bar with "Back to games" and the full menu behind the "Menu" button. The 3D dice tray opens over the map from the Rolls tab and closes with Escape. User guide: `docs/user/use-the-game-table.md`.
- Character creation "Strongest choice" advice at each step: best species per class, class tier ranking, optimized point buy (or placement of the standard array and rolls) with species bonuses, strongest skills, equipment and spells with their reasons, and "Apply the strongest build" for the chosen class. Ready-made characters now use the optimized point buy.
- Character creation help: five ready-made characters fill every step in one click and open the summary to check them; each step explains why it matters, with tips for new players; once the class is chosen, a suggestion with its reason (ability scores, skills, equipment, spells) applies in one click and stays editable.
- Character creation wizard: the step list shows which steps are done, to complete or not available yet, and any reachable step opens with a click. "Next" says exactly what is missing and stays disabled until every skill, cantrip, spell and equipment option is chosen. A warning comes before a species, class or background change clears the choices that depend on it. The summary lists every choice, each with a "Change" button.
- Combat tracker (`/combat`): characters added by hand and numbered monsters from the bestiary, initiative rolled by the server or typed in, turn order with rounds (defeated monsters skipped, characters at 0 HP keep their turns), damage, healing and temporary hit points, the 15 SRD conditions, monster stat blocks in place, a combat log, and the fight kept in the browser. The bestiary links each monster to the tracker.
- Bestiary page (`/bestiary`): search the SRD 5.1 monsters by name or text, type, size and challenge rating range, results in a table (challenge, type, size, Armor Class, hit points), and a full stat block per monster with traits, actions, reactions and legendary actions.
- Rules page (`/rules`): search the SRD 5.1 spells, items and conditions by name or text, with filters (spell level, school and class; item kind and category), 20 results per page, and a page per entry with its key facts and rules text.
- Sign-in and sign-up on the website (`/sign-in`, `/sign-up`): labeled forms usable with the keyboard, clear error messages linked to each field and announced to screen readers, "Show password" option. The menu shows the signed-in account's name and a "Sign out" button; the home page offers "My games" once signed in.
- User accounts in the API (ADR 0005): sign-up, sign-in, sign-out and current account (`/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`). Passwords hashed with argon2id, 30-day session in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie, rate limiting on sign-in and sign-up attempts.
- Main menu on every web page: Games, Characters, Dice, Bestiary, Encounters, Maps, Combat and Rules sections, plus Sign in and Create an account; current section highlighted, collapsible menu on small screens, "Skip to content" link. New home page presenting each section, `/games` page (demo campaign, GM view and player view) and `/characters` page. Features not built yet have a "Coming soon" page that links to their issue.
- Walls on the table map (ADR 0004): the GM places or removes a wall by clicking (nearest cell side, "walls" mode) or with the keyboard (area of cells and side), `table:set-walls` message. A wall blocks a token's step to the neighboring cell, and a longer move with no free path. The player view only receives walls bordering a revealed cell. Text list of walls on both views; demo walls around the ruins.
- Advantage and disadvantage on character sheet rolls (checks, saving throws, skills, attacks, initiative), for one roll at a time.
- Player rolls from the player view (`table:player-roll`): 3D dice roller, rolls always public, result broadcast live to the GM and the other players, with an announcement for screen readers.
- Author of each table roll, shown in the roll log ("Player 1 · Initiative (1d20): 14").
- Odds of the composed roll on the `/dice` page: bars or curve depending on the size of the roll, chance to reach a value (AC, DC) with the highlighted area, tooltip on hover and table of values; computed in a Web Worker.
- Roll history on the `/dice` page: "History" drawer over the dice tray, 20 rolls then "Show more", die-by-die detail and a "Roll again" button that puts the roll back into the palette.
- Paginated dice roll history (`GET /dice/rolls?limit=20&before=<cursor>`, response `{ rolls, nextCursor }`), with no gaps or duplicates even for rolls made at the same instant.
- Full-screen dice roller (`/dice`, link on the home page): dice palette (d4 to d100), bonus from -30 to +30, advantage and disadvantage on a single d20; the dice roll on a 3D tray and stop on the values rolled by the server, without any face giving the result away; large total and die-by-die detail, announced to screen readers; "reduce motion" respected.
- Dice sound effects on the dice tray (impacts on the felt, against the wood and between dice, synchronized with the animation), with a button to mute them.
- Dice roller reusable in other views (`DiceRoller`, `DiceTray`, `DicePalette`, `RollResult` in `@/features/dice`).
- Server-side dice rolls (`POST /dice/rolls`): the server rolls the dice with a secure generator and records each roll in the history (`dice_rolls` table); engine errors returned with their code and position.
- Dice engine (`@epiquest/rules`): notation (`2d6 + 3`, `4d6kh3`, `2d20kl1`, `2d6ro2`, parentheses, multiplication and division), precise errors with their position, full roll with the detail of each die, and exact probabilities (or simulated beyond a computation budget).
- Real-time table: GM view and read-only player view in a second window, on the demo campaign.
- GM commands synchronized with the player view: movement, fog, token visibility, HP (approximate condition for players), public and secret rolls.
- Character sheet export to tagged PDF (`GET /characters/:id/sheet.pdf`, "Export the sheet as PDF" link on the sheet): statistics, saving throws, skills, attacks, spells, features, inventory, money and notes; selectable text, tagged headings and lists, declared language and title, CC BY 4.0 attribution of the SRD.
- Leveling up from level 2 to level 5 (`GET` and `POST /characters/:id/level-up`): HP at the average or rolled by the server, subclass, Ability Score Improvement (+2 or +1/+1), expertise, new cantrips and spells; choices validated by the engine at the new level, level-up recorded in the history. Form on the character sheet.
- Character life: damage, healing and temporary HP, short rest (hit dice rolled by the server) and long rest, inventory with carried weight and encumbrance recomputed, money with change making, notes; each change is saved and recorded in the history (`POST /characters/:id/actions`, `GET /characters/:id/history`).
- Interactive character sheet (`/characters/[id]`): a click or Enter on a skill, a saving throw, an ability score, initiative or an attack makes the roll on the server (`POST /characters/:id/rolls`); public, private or hidden visibility; result announced to screen readers.
- Creation wizard: skills (and expertise), starting equipment, spells and summary steps with the engine's statistics; creation rejected by the server if a rule is not met. User documentation: `docs/user/create-a-character.md`.
- Creation wizard: ability scores step (point buy with remaining budget, standard array, 4d6 rolled by the server), species bonuses shown; creation options resolved from the SRD (`GET /character-drafts/:id/options`).
- Character creation wizard (web): choice of species and subspecies, class and background with their details; draft saved on the server (`/character-drafts`).
- Shared character contracts (`@epiquest/schemas`): creation draft, creation options, character sheet, rolls, character life actions and level-up.
- Character engine (`@epiquest/rules`): computation of derived statistics (ability scores, proficiency, saving throws, skills, AC, HP, spell slots, speed, encumbrance).
- SRD browsing API (`GET /srd/<entity>`, `GET /srd/<entity>/<slug>`, `GET /srd/version`): pagination, full-text search and per-entity filters.
- Automatic conversion of SRD monster attacks to the effects format during import (527 attacks out of 534), with a report of the attacks not converted.
- Game effects format (attack, saving throw, damage, healing, condition, modifier) as zod schemas in `@epiquest/schemas`, ADR 0003.
- SRD 5.1 import (`pnpm --filter @epiquest/db srd:import`): source pinned in the repository, validated, replayable without duplicates, imported version recorded in the database. Run automatically by Docker Compose.
- Database: tables for the SRD 5.1 entities (species, classes, subclasses, backgrounds, spells, items, monsters, conditions) with full-text search.
- Application skeletons: `apps/server` (NestJS, Socket.IO, `GET /health`), `apps/web` (Next.js App Router, Tailwind), `apps/mobile` (Expo Router, Android), `apps/db` (Drizzle, initial migration, migration script).
- `@epiquest/schemas` package: shared zod contracts.
- Docker Compose: `migrate` service (automatic migrations), API and web exposed in watch mode on ports 3000 and 3001.
- ADR 0002: application stack and organizing code by feature.
- pnpm + Turborepo monorepo, strict TypeScript, ESLint, Prettier.
- Git hooks: lint-staged and commitlint (Conventional Commits).
- CI (PRs to `develop` and `main`) and CD (push to `main`) pipelines.
- `@epiquest/rules` package: ability modifier and proficiency bonus, with tests.
- Docker: multi-stage `Dockerfile` (dev, build) and `compose.yaml` (PostgreSQL 16 + dev container), image build checked in CI.
- Watch mode: `docker compose watch` (synchronized sources, rebuild and tests rerun on every change) and `pnpm dev` locally.
- Project files: README, CONTRIBUTING, code of conduct, license, SRD notices, templates.

### Changed

- Table rolls (GM) made by the dice engine: the full notation (`2d20kh1 + 5`, `4d6kh3`, `2d6ro2`…), detail of each die in the roll log, precise message for an invalid expression. The `table:roll` message sends `expression` instead of `notation`.
- GM view: the roll form is replaced by the 3D dice roller (palette, dice tray, odds), with the choice between a public roll and a secret roll.
- Character sheet rolls made by the dice engine: detail of each die (`1d20 [11] + 5 = 16`), damage in the full notation. The `POST /characters/:id/rolls` response gives `groups` and `detail` instead of `dice` and `modifier`; rolls stored in the old format are deleted (migration `0008`).
- 4d6 roll of character creation made by the dice engine (`4d6kh3`).
- SRD effect dice (`diceNotationSchema`) are validated by the dice engine's parser.
- The product's text, documentation and specs are now written in English, and the web routes are in English (`/sign-in`, `/sign-up`, `/games`, `/characters`, `/dice`, `/campaigns/[campaignId]/gm`…).
