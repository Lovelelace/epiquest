# Changelog

All notable changes are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Tokens players move (server and rules): the GM creates tokens, gives them to a player of the game, sets their speed and starts a new round; a player moves their own token when the game allows it, around walls and within the speed left this round (5 ft a cell, diagonals included, `movementCost` in `@epiquest/rules`). Each player now gets their own view of the table: their tokens always shown to them, with exact HP and movement left. In the demo, Lyra is Player 1's and Brann Player 2's.
- The table of a real game: the connection is identified by the session cookie, the game's members and their display names come from the games feature, and a new game starts on a blank 20 × 15 map. Each game's table is saved in the database after every action (table `campaign_tables`, migration `0010`, ADR 0006), the actions of a table running one after the other. A player removed from the game, or a GM who hands the role over, leaves the table's rooms and is told so (`table:access-lost`). The demo game keeps its demo users, accepted at the demo table only.
- Games on the web, in a new "tavern" style (dark wood, gold and ember): "Games" lists the account's games with their role and seats, a "Join with a code" field and the demo game; "Create a game" sets the name, description, player limit and token setting; each game has a lobby with its players, settings, invitation (code and link to copy) and the way to the table, plus the GM's actions (make GM, remove, remove and block, unblock, new code, close invitations, delete) behind a confirmation dialog, and "Leave the game" for a player. Invitation links (`/join/K7QM2XTA`) show the game before joining and explain a full game, a block or a wrong code. The lobby updates live through the `/lobby` Socket.IO namespace, identified by the session cookie. Sign-in and sign-up take `?next=` to come back to an invitation. User guide: `docs/user/create-and-join-a-game.md`.
- Shared interface components (`apps/web/src/shared/components`: buttons, cards, badges, fields, alert, confirmation dialog, page shell) and the style's design tokens in `globals.css`, with the Cinzel and Inter fonts served by the app. The main menu uses the new style. New rules ARCH-18 to ARCH-21: restyled pages use these components and tokens.
- Game invitations in the API: every member sees an 8-character invite code (`K7QM-2XTA`) to share as a code or a link; a preview (`GET /invitations/:code`, also without a session) shows the game, its GM and free seats; joining (`POST /invitations/:code/join`) needs an account and refuses a full game. The GM draws a new code, closes invitations, and can remove a player with a block, then unblock them. Wrong codes are limited to 10 per IP address and 5 per account in 15 minutes. Table `campaign_bans` (migration `0010`).
- Games in the API (`/campaigns`): create a game (its creator is the GM) with a name, a description, a player limit (1 to 8) and whether players move their own token; list "my games"; settings changed by the GM; remove a player, leave a game, hand the GM role to a player, delete a game. Tables `campaigns` and `campaign_members` (migration `0010`).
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
