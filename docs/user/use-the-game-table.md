# Using the game table

The game table is where a session is played. Everyone opens it from the game's lobby (see
`create-and-join-a-game.md`): "Open the table" for the GM, "Join the table" for a player. You
need to be signed in and a member of the game; the demo game opens without an account.

If the GM removes you from the game, or you hand over the GM role, the table says so and stops
updating.

## Layout

- **Top bar**: on a table, the main menu shrinks to a slim bar so the map gets the screen. "Back
  to games" leaves the table; the "Menu" button opens the full menu.
- **Table header**: the view's name, the connection status ("Connected, syncing live"), and for
  the GM a link that opens the player view in a second window.
- **Tool rail** (GM only), on the left: what a click on the map does. "Fog" reveals or covers
  the cell; "Walls" places or removes the wall on the nearest side of the cell; "Doors" places a
  closed door there, then opens or closes it; "Token" opens the form to add a token of your own on
  the cell; "Place" chooses
  the cell where the "Bestiary" tab puts monsters; "Measure" measures a distance.
- **Map**, in the middle: it grows to fill the screen, with square cells.
- **Panel**, on the right, in tabs:
  - **Rolls**: roll the dice and read the roll log. The GM chooses whether a roll is public or
    secret.
  - **Combat**: the turn order of the combat running on the table (see below).
  - **Bestiary** (GM only): find a monster and place tokens of it on the map (see below).
  - **Rules**: look up an SRD spell, item or condition without leaving the table. Choose what to
    look in, type a name or a word, then open a result; "Back to the results" returns to the list.
  - **Tokens**: every token with its type, position and hit points. The GM also sees the hidden
    tokens and their notes, and moves tokens or changes their hit points from here.
  - **Map** (GM only): the list of walls and doors, with a button to open or close each door,
    a map of the library to place, the fog mode, and forms to reveal or cover the fog and to
    place walls or doors over an area.

"Hide the panel" gives the whole width to the map; "Show the panel" brings it back.

## Putting the characters on the map

Each player chooses their character in the game's lobby. In the "Tokens" tab, the GM finds them
under "Players' characters" and clicks "Add … to the map": the token goes next to the cell chosen
with the "Place" tool, with the sheet's hit points, Armor Class, initiative bonus and attacks, and
belongs to its player at once. The server reads the sheet itself. The demo game has its own
characters.

The token stays linked to the sheet: damage and healing it takes at the table (an attack, a
saving throw, a change in the token's hit points) are written on the character sheet, and appear
in its history ("Took 3 damage."). Temporary hit points are handled by the sheet: it spends them
first. If the player takes the character out of the game, the token stays on the map but no longer
changes the sheet.

## Condition effects

The table applies the SRD conditions to the rolls it makes:

- **Attacks:** a blinded, frightened, poisoned, prone or restrained attacker has disadvantage; an
  invisible one has advantage. Attacks against a blinded, paralyzed, petrified, restrained,
  stunned or unconscious target have advantage, against an invisible one disadvantage. A prone
  target gives advantage within 5 feet and disadvantage beyond. A hit on a paralyzed or
  unconscious target from within 5 feet is a critical hit.
- **Saving throws:** a paralyzed, petrified, stunned or unconscious creature fails Strength and
  Dexterity saves without rolling; a restrained one has disadvantage on Dexterity saves.
- The advantage or disadvantage the GM picks counts as one more source: with at least one of each,
  the roll is normal. The result says why ("with advantage: target prone, within 5 ft").

**Durations:** before ticking a condition, type how many rounds it lasts in "Lasts". A timed
condition loses a round at the end of each of its creature's turns and ends on its own, with an
announcement. Leave the field empty for a condition that lasts until you remove it.

## Placing a prepared map

Maps are drawn in advance in the map library ("Maps" in the main menu, see
[Drawing a map](draw-a-map.md)). In the "Map" tab, "Place a map from the library" puts one on the
table for everyone, after a confirmation: the fog starts over, tokens outside the new map leave
the table and areas of effect are removed.

If the map has a picture, it shows under the grid. Players only receive the picture of the
revealed squares: the server paints the others over before sending it.

## Fog: by hand or automatic

In the "Map" tab, "Fog mode" chooses how the fog is revealed:

- **By hand** (default): the GM reveals and covers squares with the "Fog" tool or the form.
- **Automatic**: what the visible characters see is revealed as they move, through open doors
  but not through walls or closed doors. Revealed squares stay revealed, as players remember
  them; the GM can still cover them by hand. Monsters and hidden tokens reveal nothing.

## Saving the game

The table is saved on its own: every move, roll, message or journal entry is kept in the
database, and the table is the same after a restart of the server. A new campaign starts with an
empty map under fog.

**Save points** keep a copy to come back to. In the "Map" tab, open "Save points", name the copy
("Before the ambush", "End of session 3") and choose "Save the table". "Restore" brings the whole
table back to that moment for everyone (tokens, fog, combat, chat, journal) after a confirmation;
save the table first to keep what happened since. Character sheets are not changed by a restore.
A campaign keeps up to 20 save points.

## Journal

The "Journal" tab keeps the GM's written material: notes, a letter the party finds, the
description of a place.

- **GM**: write a title and a text (up to 5,000 characters), then "Save". An entry stays with the
  GM until "Shared with the players" is checked, or "Share" is chosen in the list; "Take back"
  removes it from the players' screens. "Delete" asks for confirmation.
- **Players**: their "Journal" tab shows the shared entries; their screen reader announces each
  new or updated entry ("New in the journal: The goblin's note.").

A journal holds up to 30 entries.

## Pointing at a cell (ping)

**Shift+click** a cell: a ring pulses on it for three seconds on every screen at the table, with
your name ("Look, the lever is here!"). It works in the GM view and the player view, whatever the
map tool. "Point at a cell with the keyboard", under the map, does the same from a column and a
row, and screen readers read each ping ("Player 1 points at column 5, row 3."). Pings are not
saved, and each person can ping twice a second at most.

## Chat

The "Chat" tab opens on the message box, above the dice roller and one log where messages and
rolls follow each other, newest first.

- **Players** write to "The whole table" or to "The GM only". A whisper reaches the GM alone: it
  never goes to the players' screens (the sender keeps a copy marked "[To the GM]").
- **The GM** writes as themself or, with "Speak as", as one of the tokens: "Goblin Boss (GM): Who
  dares enter my lair?".

Enter sends; Shift+Enter starts a new line. Players' screen readers read each new message ("Goblin
Boss says: …"). The table keeps the last 100 messages.

## Health on the map

A bar under each token with hit points shows what it has left: green above half, amber down to a
quarter, red below. At 0, the token is greyed and crossed out (down or defeated). The GM sees
every token's exact share; players see the exact share of the characters and, for creatures, the
same approximate status as in their token table (unharmed, wounded, bloodied, down).

## Conditions

The GM opens "Conditions" under the selected token (Tokens tab) or under the acting combatant
(Combat tab) and checks the SRD conditions: prone, poisoned, frightened… The map shows a badge
with their number on the token (its tooltip names them), and both token tables list them.
Players see the conditions of the tokens they can see, and their screen reader announces each
one starting and ending ("Goblin Scout is prone.").

## Areas of effect

Spells like Fireball or Burning Hands cover an area. In the "Combat" tab, "Areas of effect"
prepares one:

1. Choose the **shape** (sphere, cone, cube or line) and its **size** in feet: radius of a sphere,
   length of a cone or a line, side of a cube.
2. Pick the **"Area"** tool on the left of the map, then click the center of a sphere, or the
   start of a cone, cube or line (usually the caster's cell) and the cell it points at. The
   "Starts from" and "Points at" fields do the same with the keyboard.
3. The map shows a preview, and the panel lists who is inside. "Draw the area" shows it to the
   table; uncheck "Visible to players" for a trap only the GM sees.

A cell is in the area when its center is. The cell a cone, cube or line starts from is not part of
it, like the caster. Players see the areas on the map and, in their "Tokens" tab, each area with
the tokens inside; their screen reader announces each area drawn or erased. "Erase" removes an
area. The map shows up to 20 areas at once.

## Saving throws

Below the areas, "Saving throw" makes several tokens save at once, like a Fireball:

1. **Who saves**: check the tokens, or pick an area in "Take the targets from an area" to check
   everyone standing in it.
2. **Ability** and **DC** (the Difficulty Class: the spell's save DC, a trap's DC…).
3. **Damage on a failure** (dice such as `8d6`, or empty for a save without damage) and its type.
4. **On a success**: half damage (most spells) or none.
5. **"Roll the saving throws"**: the server rolls a d20 plus each token's bonus against the DC, a
   total equal to or higher than the DC succeeds. The damage is rolled **once for everyone**, as
   the rules say, then taken from the hit points with "Apply the damage".

The panel lists each result ("Goblin Scout: 9, failure, 38 fire damage (0 / 7 HP)."), and every
roll goes to the log; the save of a hidden token stays secret. Tokens get their bonuses from the
character sheet, from the SRD stat block when placed from the bestiary, or from the demo data. A
token without known bonuses rolls with +0, and the panel says so.

## Attacking

At the top of the "Combat" tab, "Attack" makes one token attack another, like an attack card on
a virtual tabletop:

1. **Attacker**: the combatant whose turn it is, by default. Monsters placed from the bestiary
   and characters added from their sheet come with their attacks.
2. **With**: the attack, with its bonus to hit and its damage.
3. **Target**, then normal roll, advantage or disadvantage.
4. **"Roll the attack"**: the server rolls the d20 plus the bonus against the target's Armor
   Class. A natural 20 always hits and doubles the damage dice; a natural 1 always misses. On a
   hit, the damage is rolled and, with "Apply the damage on a hit", taken from the target's hit
   points.

The result is spelled out ("Lyra hits Goblin 1 (17 against Armor Class 15): 6 damage, Goblin 1
now has 1 / 7 HP.") and both rolls go to the roll log. They are secret when a hidden token takes
part, or when "Secret roll" is checked. When the target's Armor Class is unknown, the damage is
rolled but not applied: the GM decides.

## Running a combat on the table

The "Combat" tab works like a virtual tabletop's combat tracker, shared live with the players.

1. **Add the combatants**: choose a token and "Add to the combat", or "Add every token with hit
   points".
2. **Initiative**: type a combatant's initiative bonus and "Roll initiative", or "Roll initiative
   for the N without one". The server rolls `1d20 + bonus`; the roll goes to the roll log, secret
   when the token is hidden from players.
3. **"Start the combat"**: round 1 begins with the highest initiative. "Next turn" and "Previous
   turn" pass the turn; after the last combatant, a new round starts. A creature at 0 HP is
   skipped; a character at 0 HP keeps its turns for its death saving throws.
4. **Damage and healing**: type an amount, then "Damage" or "Heal". Hit points never go below 0 or
   above the maximum, and the players' view updates at once.
5. **"End the combat"** clears the turn order.

On the map, the token whose turn it is has an amber ring. Players see the round, whose turn it is
and the turn order in their own "Combat" tab, and their screen reader announces each new turn.
They never see a combatant hidden from them: while one acts, their tab says "a hidden creature is
acting".

## Moving tokens

The GM drags a token with the mouse and drops it on another cell, whatever the map tool. The move
follows the same rules as from the "Tokens" tab: it is refused if walls close every path to that
cell, and the header says why ("Goblin Scout cannot go there: A wall blocks this move."). From the
keyboard, select the token in the "Tokens" tab and use the arrow keys or the move buttons.

## Players moving their own tokens

The GM can give a token to a player: in the "Tokens" tab, select the token and choose the player
in "Player" ("Nobody (GM only)" takes it back). A player only moves tokens given to them, and only
if the game allows it: the GM turns on "Players move their own token" in the game's settings, in
the lobby. The demo game always allows it.

A player always sees the tokens given to them, even hidden or in the fog, with a star (★), their
exact hit points and the movement they have left. Nobody else learns whose a token is.

To walk a token, click it on the map: the cells it can reach are outlined. Click one of them to
go there. Any other click measures a distance, as before. From the keyboard, the "My tokens"
panel under the map does the same: "Move", then the arrow keys or the direction buttons, one cell
at a time.

Every cell costs 1.5 m (5 ft), diagonals included, as on a grid in the SRD rules. Walls and closed
doors block the way, and a diagonal cannot cut a corner that a wall touches. A token cannot walk
further than its speed, and only walks on revealed cells: the fog stays the GM's to open. A token
that is grappled, restrained, paralyzed, petrified, stunned, unconscious or at 0 hit points cannot
move at all; its movement left shows 0. Prone or incapacitated alone still lets it move (crawling
is left to the GM).

Outside and in combat:

- **Outside combat**, the GM gives everyone their movement back with "New round" in the "Tokens"
  tab, or one token with "Give … its movement back".
- **In combat**, a token can only walk on its own turn, and gets its whole movement back when its
  turn starts.
- **Dash**: when a creature takes the Dash action (or a bonus action that does the same), the GM
  clicks "Dash" in the "Tokens" tab: the token gets its speed again until its movement is given
  back.

The GM's own moves are free.

### Speeds

A character put on the map from its sheet has its sheet's speed; a monster from the bestiary, its
walking speed; any other token, 9 m (30 ft). The GM changes it in the "Tokens" tab ("Speed (m)").

### Adding a token of your own

Pick the "Token" tool and click a cell, or click "Add a token…" in the "Tokens" tab. Give it a
name, a kind, its maximum hit points (none for an object), its speed in metres, whether players
see it, and the player it belongs to.

## Measuring a distance

Click a start cell, then an end cell: a line joins them and the distance shows under the map,
such as "6 cells: 30 feet (9 m)". Every step to a neighboring cell counts 5 feet, diagonals
included, as on a grid in the SRD rules. A third click starts a new measure; "Clear the measure"
removes it. "Measure with the keyboard" does the same by typing the two cells.

The GM picks the "Measure" tool first; players just click the map. A measure is only on your own
screen: the others do not see it.

## Placing monsters from the bestiary

In the "Bestiary" tab, search a monster by name, then "Choose" it. Say how many, and where: type
the column and row, or pick the "Place" tool and click a cell. "Place on the map" puts the tokens
on the free cells nearest to that cell, numbered after those already there ("Wolf 1", "Wolf 2"…),
with the monster's hit points, and its Dexterity modifier as initiative bonus.

The new tokens are hidden from players unless "Visible to players right away" is checked: show
them from the "Tokens" tab when the party discovers them. With "Add to the combat" checked, they
join the combat at once. In the "Combat" tab, "Stat block" opens the monster's full stat block.

"Prepared encounters", in the same tab, places a whole encounter prepared on the
[Encounters page](prepare-an-encounter.md) in one click, with the same options.

"Remove from the map", in the "Tokens" tab, takes a token off the table and out of the combat.

## Rolling dice

In the "Chat" tab, "Open the dice tray" opens the 3D dice tray over the map. Choose the dice,
then "Roll the dice": the server rolls them and the result shows up in the roll log of everyone
who can see it. "Close", or the Escape key, closes the tray.

## With the keyboard

Everything on the table works with the keyboard alone:

- In the panel, the arrow keys move from one tab to the next, Home and End go to the first and
  the last tab, and Tab goes into the tab's content.
- In the "Tokens" tab, the arrow keys move the selected token while a move button has focus.
- For a player, the arrow keys walk their token in the "My tokens" panel, once "Move" is pressed.
- In the "Map" tab, the "Fog" and "Walls" forms do what a click on the map does, over a whole
  area. See [Drawing walls and doors on the map](draw-walls.md).

The map itself is a picture for screen readers: its text equivalent is the token table and the
wall list.

## In the mobile app

In a game's lobby, "Join the table" shows the map live, as the players see it: what the GM
reveals, with the map's picture if it has one, the tokens you can see, the walls, the doors and the
areas. Your own tokens have a star.

- **Move** the map with one finger and **zoom** with two, or use the buttons under it: "Zoom out",
  "Zoom in" and "Whole map".
- Under the map, "On the map" lists the tokens with their position, health and conditions. **Tap
  one** to find it on the map. The areas of effect, the walls and the doors are listed below.
- During a combat, the round and whose turn it is are shown, and that token has a gold ring.
- With TalkBack, the changes (moves, turns, rolls, messages) are read as they happen.
- The phone does not lock itself while the table is open. If the connection is lost, the map stays
  and comes back up to date by itself.

**Moving your token**, when the game lets players move theirs: tap your token (★), the map zooms on
it and outlines the cells within reach; tap one of them. "My token" does the same with buttons, one
cell at a time, and tells the movement you have left. In a combat, wait for your turn.

The **Combat** tab gives the turn order and says when it is your turn. The **Dice** tab rolls your
dice at the table: everyone sees the result, with your name, also on the website.

Chatting, the journal and measuring are on the website for now, and so are the GM's tools.
