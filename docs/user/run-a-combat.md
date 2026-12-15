# Run a combat

The **Combat** page (`/combat`, in the main menu) is the GM's tracker: turn order, rounds, hit points and conditions. Nothing happens on its own: every change is the GM's. The fight is kept in this browser, so a reload or a closed tab loses nothing.

To run a combat that the players follow live, on the map, use the "Combat" tab of the game table
instead (see [Using the game table](use-the-game-table.md#running-a-combat-on-the-table)).

## Adding combatants

- **A character**: name, initiative bonus, hit points and Armor Class (optional), then "Add the character".
- **Monsters from the bestiary**: type a name, "Find", choose how many (1 to 10) and "Add". Copies are numbered ("Goblin 1", "Goblin 2"…, after those already in the fight), with the SRD hit points, Armor Class and Dexterity bonus for initiative.
- From a monster's page in the bestiary, "Add to the combat tracker" opens the tracker with that monster added.

## Initiative and turns

"Roll initiative" rolls 1d20 + bonus for every combatant still without one. The **server** rolls the dice, the detail is shown on each card (`1d20 [19] + 2 = 21`) and the roll goes to the dice history. A player who rolls their own die can type the value in the card's "Initiative" field instead.

"Start the combat" stays disabled while someone has no initiative, and the list of who is missing is shown. Then:

- the order goes from the highest initiative to the lowest (then the highest bonus);
- "Next turn" and "Previous turn" move through it and count the rounds; the current combatant is highlighted (▶) and announced to screen readers ("Round 2: Goblin 1's turn");
- a monster at 0 hit points is **defeated** and skipped; a character at 0 is **down** and keeps their turns for death saving throws;
- "End the combat" stops the rounds and keeps the combatants.

## On each card

- **Amount**, then **Damage**, **Heal** or **Temporary HP** (`Enter` in the field deals the damage). Temporary hit points absorb damage first and do not stack: the higher value is kept. Healing never goes above the maximum.
- **Conditions**: the 15 SRD conditions, as checkboxes; "What the conditions do" opens them in the Rules page.
- **Show the stat block** (monsters): the full stat block, inside the card.
- **Remove**: takes the combatant out; if it was their turn, the turn passes on.

The **combat log** lists every change, newest first (the last 50). "Clear the tracker" empties everything, after a confirmation.
