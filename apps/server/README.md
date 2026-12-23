# @epiquest/server

The product's HTTP and real-time API, built with [NestJS](https://nestjs.com) and
[Socket.IO](https://socket.io). The server is authoritative: dice rolls, combat actions and
permissions are computed and checked here (rules SEC-01 to SEC-03).

## Layout

```text
src/
├── features/          one folder per feature (see features/README.md)
│   ├── auth/          accounts, cookie sessions and attempt limiting (/auth/...)
│   ├── campaigns/     games, settings, members and invitations (/campaigns/..., /invitations/...)
│   ├── dice/          free dice rolls, made by the server, and their history (/dice/rolls)
│   ├── maps/          map library and pictures of a campaign (/campaigns/:id/maps, /map-images)
│   ├── srd/           browsing the SRD data (GET /srd/...)
│   └── table/         GM / player synchronization: Socket.IO rooms, projection for players
├── shared/
│   ├── campaigns/     campaign membership (CAMPAIGN_MEMBERSHIP), demo directory until #96
│   ├── config/        reading and validating environment variables
│   ├── database/      Drizzle connection (DATABASE token), provided by @epiquest/db
│   ├── health/        GET /health
│   ├── rate-limit/    attempt limiter and 429 TOO_MANY_ATTEMPTS with Retry-After
│   └── realtime/      Socket.IO adapter (CORS) and ping/pong test gateway
├── app.module.ts      root module: imports the shared modules and the feature modules
└── main.ts            startup
```

## Commands

| Command                                       | Purpose                                                                         |
| --------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm --filter @epiquest/server dev`          | Server in watch mode on http://localhost:3000                                   |
| `pnpm --filter @epiquest/server test`         | Tests (Vitest + SWC for decorators)                                             |
| `pnpm --filter @epiquest/server build`        | Compiles to `dist/`                                                             |
| `pnpm --filter @epiquest/server start`        | Runs the compiled version                                                       |
| `pnpm --filter @epiquest/server measure:sync` | Measures the synchronization delay (see `docs/measurements/synchronization.md`) |

Environment variables: `PORT`, `DATABASE_URL`, `WEB_ORIGIN`, `COOKIE_INSECURE` (see
`.env.example`).

## Routes

Responses are validated against the contracts in `@epiquest/schemas`. Errors have the shape
`{ code, message, details? }`.

### `GET /health`

Responds `{ "status": "ok" }`.

### Accounts and sessions

Detailed choices in ADR 0005. Contracts: `registerRequestSchema`, `loginRequestSchema` and
`accountSchema` in `@epiquest/schemas`.

| Route                                             | Purpose                                                                                                                     |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/register`                             | Creates an account `{ email, displayName, password }` and opens its session                                                 |
| `POST /auth/login`                                | Opens a session `{ email, password }`                                                                                       |
| `POST /auth/app/register`, `POST /auth/app/login` | Same for the mobile app: returns `{ token, account }`, without a cookie. The app then sends `Authorization: Bearer <token>` |
| `POST /auth/logout`                               | Closes the session and clears the cookie (`204`, even without a session)                                                    |
| `GET /auth/me`                                    | Account of the open session `{ id, email, displayName }`, or `401`                                                          |

The session lives in the `epiquest_session` cookie (`HttpOnly`, `Secure`, `SameSite=Lax`,
30 days): the web app calls the API with `credentials: "include"`. Errors: `INVALID_CREDENTIALS`
(`401`, same response for an unknown address), `UNAUTHENTICATED` (`401`), `EMAIL_TAKEN`
(`409`), `TOO_MANY_ATTEMPTS` (`429`, with `Retry-After`) beyond 10 sign-ins per email address or
30 per IP in 15 minutes, or 5 sign-ups per IP in one hour.

### Games and members

Contracts: `createCampaignRequestSchema`, `updateCampaignRequestSchema`,
`transferGmRequestSchema`, `banMemberRequestSchema`, `campaignSchema` and `campaignSummarySchema`
in `@epiquest/schemas`. Every route needs a session (`401 UNAUTHENTICATED` otherwise).

| Route                                          | Purpose                                                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `POST /campaigns`                              | Creates a game `{ name, description?, maxPlayers?, playersMoveTokens? }`; its creator is the GM |
| `GET /campaigns`                               | The user's games, newest first: role, GM name, player count                                     |
| `GET /campaigns/:id`                           | The game, its settings, members and invite code; blocked players for the GM only                |
| `PATCH /campaigns/:id`                         | Changes settings (GM only, at least one)                                                        |
| `DELETE /campaigns/:id`                        | Deletes the game and its memberships (GM only, `204`)                                           |
| `DELETE /campaigns/:id/members/:userId`        | Removes a player (GM), or leaves the game (a player with their own identifier)                  |
| `PUT /campaigns/:id/character`                 | A player's character for the game `{ characterId }`, one of theirs, or `null`                   |
| `GET /campaigns/:id/members/:userId/character` | The sheet of a member's character, to read, for any member                                      |
| `POST /campaigns/:id/transfer-gm`              | Hands the GM role to a player `{ userId }`; the former GM becomes a player                      |
| `POST /campaigns/:id/invite-code`              | Draws a new invite code (GM only): the old one stops working; closed invitations reopen         |
| `DELETE /campaigns/:id/invite-code`            | Closes invitations (GM only): `inviteCode` becomes `null`                                       |
| `POST /campaigns/:id/bans`                     | Removes a player and blocks them `{ userId }` (GM only)                                         |
| `DELETE /campaigns/:id/bans/:userId`           | Unblocks a player (GM only, `204`)                                                              |

A game has 1 to 8 players (5 by default), the GM not counted, and always exactly one GM: a
partial unique index refuses a second one. Members are shown by display name, never by email
address. Errors: `CAMPAIGN_NOT_FOUND` (`404`, also for a game the user is not a member of, so as
not to reveal which games exist), `GM_ONLY` (`403`), `MEMBER_NOT_FOUND` (`404`),
`GM_CANNOT_LEAVE` (`409`: hand over the role or delete the game), `MAX_PLAYERS_TOO_LOW`
(`409`, with `details.playerCount`) and `BAN_NOT_FOUND` (`404`). `playersMoveTokens` applies
at the table (see below).

A player brings one character to the game, one of theirs, in one game at a time. Errors:
`CHARACTER_NOT_FOUND` (`404`, also for someone else's), `GM_HAS_NO_CHARACTER` and
`CHARACTER_IN_ANOTHER_GAME` (`409`), `NO_CHARACTER_CHOSEN` (`404`, when reading the sheet). The
character leaves the game with its player, or when they become the GM. The sheet read through the
game comes without the player's notes.

### Characters

Every `/characters` route needs a session and answers for that account's characters only:
someone else's is `404 CHARACTER_NOT_FOUND`, as if it did not exist (SEC-07). `GET /characters`
lists them, the last changed first. The creation wizard (`/character-drafts`) also works without a
session: a visitor's draft opens for whoever has its address, an account's draft for that account
only. `POST /character-drafts/:id/character` needs a session: the character belongs to it, and the
draft is deleted. The games feature depends on this one, never the other way round.

### Invitations

Every member sees the game's invite code and may share it, as a code (`K7QM-2XTA`) or a link to
the web app's `/join/K7QM2XTA`; only the GM draws a new one or closes invitations. Codes have 8
characters drawn securely from 31 letters and digits (no I, L, O, 0 or 1); the API accepts them
in any case, with or without the dash or spaces (`normalizeInviteCode`, `formatInviteCode`).
Contract: `invitationPreviewSchema`.

| Route                          | Purpose                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------- |
| `GET /invitations/:code`       | What the invitation shows: game name, GM name, players and limit, and `status`. No session needed |
| `POST /invitations/:code/join` | Joins the game as a player (session needed) and returns the game (`200`)                          |

`status` is `open` or `full`, and for a signed-in account also `member` (already in the game:
`campaignId` is then given, to open the lobby) or `banned` (removed and blocked by the GM).
Joining as a member returns the game without error. A player removed with
`DELETE /campaigns/:id/members/:userId` may come back with the code; a blocked one may not until
the GM unblocks them. Errors: `INVITE_NOT_FOUND` (`404`, the same for a code that never existed,
was replaced or whose invitations are closed), `CAMPAIGN_FULL` (`409`, the game's row is locked
while joining so two players cannot take the last seat), `BANNED_FROM_CAMPAIGN` (`403`), and
`TOO_MANY_ATTEMPTS` (`429`, with `Retry-After`) after 10 wrong codes per IP address or 5 per
account in 15 minutes. Only wrong codes count.

The lobby updates live on the Socket.IO namespace `/lobby` (`LOBBY_EVENTS` in
`@epiquest/schemas`). The session cookie sent with the handshake identifies the connection. A
member emits `lobby:watch { campaignId }` (acknowledged `{ ok: true }`, or `UNAUTHENTICATED` /
`CAMPAIGN_NOT_FOUND`); the server then sends `lobby:changed { campaignId }` after every change to
the game's settings, members or invitations, and the client reads the game again over HTTP.
Nothing else travels on the socket. A member who is removed gets that last notice and is then
dropped from the room.

### Browsing the SRD

Public, read-only data. `<entity>` is `species`, `classes`, `subclasses`, `backgrounds`,
`spells`, `items`, `monsters` or `conditions`.

| Route                      | Purpose                                                  |
| -------------------------- | -------------------------------------------------------- |
| `GET /srd/<entity>`        | Paginated list: `{ items, page, pageSize, total }`       |
| `GET /srd/<entity>/<slug>` | Detail: summary, `description` and `data` (source entry) |
| `GET /srd/version`         | Imported SRD version (repository, tag, commit, date)     |

List parameters:

| Parameter                                  | Entities               | Purpose                                                                     |
| ------------------------------------------ | ---------------------- | --------------------------------------------------------------------------- |
| `q`                                        | all                    | Full-text search (name and description) or name prefix, sorted by relevance |
| `page`                                     | all                    | Page number, starting at 1 (default 1)                                      |
| `pageSize`                                 | all                    | Entries per page, from 1 to 100 (default 20)                                |
| `class`                                    | `spells`, `subclasses` | Class slug (`wizard`)                                                       |
| `level`                                    | `spells`               | Level, from 0 (cantrip) to 9                                                |
| `school`                                   | `spells`               | School (`evocation`)                                                        |
| `kind`                                     | `items`                | `equipment` or `magic_item`                                                 |
| `category`                                 | `items`                | Category (`weapon`, `armor`…)                                               |
| `rarity`                                   | `items`                | Rarity (`rare`, `very rare`…)                                               |
| `type`                                     | `monsters`             | Creature type (`humanoid`)                                                  |
| `size`                                     | `monsters`             | Size (`tiny` to `gargantuan`)                                               |
| `minChallengeRating`, `maxChallengeRating` | `monsters`             | Challenge rating bounds (1/4 = `0.25`)                                      |

Example: `GET /srd/spells?class=wizard&level=3&q=fire`.

Error codes: `INVALID_QUERY` (400, invalid parameter, per-field details in `details`),
`SRD_ENTITY_NOT_FOUND` (404, unknown entity), `SRD_ENTRY_NOT_FOUND` (404, unknown slug),
`SRD_NOT_IMPORTED` (404, version requested before any import).

### Dice rolls

| Route                                      | Purpose                                                                                                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /dice/rolls`                         | Makes a roll and stores it in the history                                                                                                                 |
| `GET /dice/rolls?limit=20&before=<cursor>` | History page by page, from newest to oldest: `{ rolls, nextCursor }` (`limit` from 1 to 100, 20 by default; `before` = `nextCursor` of the previous page) |

`POST /dice/rolls` makes a roll with the dice engine from `@epiquest/rules`. The server rolls the
dice itself with `crypto.randomInt` (SEC-01, SEC-02): the client only sends the expression.

```json
{ "expression": "2d20kh1 + 5", "label": "Sword attack" }
```

Response `201`: `{ id, expression, label, total, groups, detail, rolledAt }`, for example
`"detail": "2d20kh1 [(5), 7] + 5 = 12"`. The label is optional (100 characters at most) and
returned as is: the interface must escape it when displaying it. Contracts:
`diceRollRequestSchema` and `diceRollSchema` in `@epiquest/schemas`. The notation and the fields
are described in detail in [docs/technical/dice.md](../../docs/technical/dice.md).

Errors (400): `INVALID_INPUT` if the request does not match the contract, otherwise the engine's
code (`INVALID_DIE_SIZE`, `DIVISION_BY_ZERO`…), with the offending position in `details.span` so
it can be highlighted in the input.

The history (`dice_rolls` table) is not yet tied to a campaign or a player: those concepts do not
exist in the database yet. Rejected rolls are not stored.

`GET /dice/rolls` returns `{ rolls, nextCursor }` (contract `diceRollsPageSchema`). For the next
page, pass `nextCursor` as `before`; it is `null` on the last page. A cursor that is not a roll id
is rejected (`INVALID_INPUT`), and so is an unknown cursor (`UNKNOWN_CURSOR`).

Probabilities have no route: the web and mobile apps compute them themselves with
`diceProbabilities` from `@epiquest/rules`.

### Maps

The GM's map library (ADR 0007). Every route is refused to anyone but the game's GM
(`UNAUTHENTICATED`, `NOT_A_MEMBER`, `FORBIDDEN`), with the table's rule (`MapAccess`): the
session cookie in a game, the demo user of `?user=` in the demo campaign only. A deleted game's
maps and pictures are deleted with it.
Contracts: `packages/schemas/src/maps.ts`.

| Route                                               | Purpose                                                      |
| --------------------------------------------------- | ------------------------------------------------------------ |
| `GET /campaigns/:campaignId/maps`                   | The maps, without their walls: `{ maps }`                    |
| `POST /campaigns/:campaignId/maps`                  | New empty map `{ name, columns, rows }` (50 per campaign)    |
| `GET /campaigns/:campaignId/maps/:mapId`            | A map with its walls and doors                               |
| `PUT /campaigns/:campaignId/maps/:mapId`            | Saves name, size, walls and picture (`WALL_OUTSIDE_MAP`)     |
| `DELETE /campaigns/:campaignId/maps/:mapId`         | Deletes a map; a table showing it keeps its copy             |
| `GET /campaigns/:campaignId/map-images`             | The pictures: `{ images }`                                   |
| `POST /campaigns/:campaignId/map-images`            | Multipart field `image`: PNG, JPEG or WebP, 10 MB, 8192 px   |
| `GET /campaigns/:campaignId/map-images/:imageId`    | The stored picture (WebP), cached by the browser             |
| `DELETE /campaigns/:campaignId/map-images/:imageId` | Deletes a picture no map uses (`MAP_IMAGE_IN_USE`)           |
| `GET /campaigns/:campaignId/table/background`       | For every member: the table's picture masked outside the fog |

An uploaded file is recognized from its first bytes, decoded with `sharp` under a pixel limit and
re-encoded as WebP (SEC-16): its metadata is dropped. Errors: `UNSUPPORTED_MAP_IMAGE` (415),
`MAP_IMAGE_TOO_LARGE` (413, while receiving), `MAP_IMAGE_DIMENSIONS_TOO_LARGE` (400),
`TOO_MANY_MAP_IMAGES` (409).

The masked picture is made from the table state at the time of the request, so it never shows
more than the players' view; its version, in `playerView.map.background.version`, changes with
the revealed cells and only serves the cache. The last 32 masked pictures are kept in memory.

## Real-time table

Each Socket.IO connection is identified by the session cookie sent with the handshake (ADR 0005),
then joins the room for its campaign and audience with `table:join`: `campaign:<id>:gm` or
`campaign:<id>:players`. The GM room receives the full state (`table:state`), the players' room
the view projected by `projectForPlayers` (`table:player-view`), the only function that decides
what players see (SEC-09). The contracts are in `@epiquest/schemas` (`src/table.ts`).

GM actions (`table:move-token`, `table:set-fog`, `table:set-token-visibility`,
`table:set-hit-points`, `table:roll`, `table:set-fog-mode`, `table:load-map`…) are validated, refused to any connection that is not in the
GM room, applied by pure functions (`table-actions.ts`), then broadcast: full state to the GM,
projected view to the players, only if what they see has changed (a secret roll or a hidden token
being moved sends them nothing). Rolls are made by the server.

With the automatic fog (`fogMode: "automatic"`), every change that may change what characters see
(a move, a door, a visible character, a new map) reveals the cells they see, with `visibleCells`
from the rules, before the state is saved and sent (`auto-fog.ts`). `table:load-map` copies a
library map into the table state: editing the library afterwards does not change the table.

`table:roll` receives `{ campaignId, label, expression, visibility }` and rolls the expression
with the dice engine (`EngineDiceRoller`, `DiceRoller` interface), like `POST /dice/rolls`: the
full notation is accepted (`2d20kh1 + 5`, `4d6kh3`, `2d6ro2`…). The roll stored in the table's
history has the same fields (`expression`, `groups`, `detail`), plus its visibility. An invalid
expression is rejected (`INVALID_DICE_NOTATION`) with the engine's message. The acknowledgement
of an accepted roll carries the roll: `{ ok: true, roll }`.

Players roll with `table:player-roll`: `{ campaignId, label, expression }`. The roll is always
public and broadcast to everyone; it is refused to a connection that has not joined this
campaign's table or whose user is no longer a member. Each roll carries its author
(`author: { id, name }`), whose name is the member's display name.

Players walk the tokens the GM gives them. A token has an owner (`ownerId`, a player of the game
or `null`), a walking speed in feet (`speed`, 30 by default; a character's from its sheet, a
monster's from its stat block) and the movement used since it was last given back
(`movementUsed`, `extraMovement`). The GM gives a token with `table:set-token-owner` (refused with
`OWNER_NOT_A_PLAYER` for anyone but a player of the game, or with `table:add-tokens`), sets its
speed with `table:set-token-speed`, grants a Dash with `table:dash` (the token's speed added until
the next reset) and gives movement back outside combat with `table:new-round` (every token, or one
with `tokenId`). In combat, a token gets its movement back at the start of its turn.

A player walks their token with `table:move-own-token { campaignId, tokenId, position }`, checked
in this order: the game allows it (lobby setting "players move their own tokens", read with the
members; always on in the demo) or `PLAYERS_CANNOT_MOVE`; the token is theirs or `NOT_YOUR_TOKEN`;
in a started combat, a combatant walks on its own turn only (`NOT_YOUR_TURN`); a grappled,
restrained, paralyzed, petrified, stunned or unconscious token, or one at 0 HP, does not move
(`TOKEN_CANNOT_MOVE`, `immobilizedBy` in `@epiquest/rules`, and its movement left is 0); the target
must be revealed (`CELL_IN_FOG`) and the walk stays on revealed cells, so that answers never depend
on the walls in the fog (ADR 0004); then the shortest
walk (`movementCost` in `@epiquest/rules`: 5 ft a cell, diagonals included, no wall, closed door or
cut corner crossed) must fit in the movement left (`NOT_ENOUGH_MOVEMENT`, or `BLOCKED_BY_WALL` when
no walk gets there). The GM's own moves (`table:move-token`) stay free.

`table:add-character` only places a character that a player brought to the game
(`CHARACTER_NOT_FOUND` otherwise), and its token is that player's. Damage and healing are written on
the sheet only while the character is in the game.

Each player gets their own projection (`projectForPlayers(state, viewerId)`): the tokens the GM gave
them are always shown to them, hidden or in the fog, with exact hit points and
`movement: { speed, left }`; every other token says `isMine: false` and `movement: null`, so nobody
learns whose another token is. A player who owns no token gets the view shared by the room.

Who belongs to which game comes from the games feature: `CampaignDirectory` reads a game's members
(`CampaignsService.tableMembersOf`) when a connection joins its table and whenever they change,
so that every action still checks roles synchronously. When a game's members change, the gateway
checks the connections of its rooms again: a removed player, or a former GM in the GM room, leaves
the room and receives `table:access-lost { error }`; nothing more is sent to them. A `table:join`
sent together with the handshake waits for the session to be read.

The demo game stays open without an account: the demo directory (`DemoCampaignMembership`) knows
the campaign `5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c`, its GM `demo-gm` ("GM") and two players
`demo-player-1` and `demo-player-2` ("Player 1", "Player 2"), sent by the client in
`auth: { userId }`. These names are accepted at the demo table only.
