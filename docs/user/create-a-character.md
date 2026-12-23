# Create a character

The creation wizard starts from the home page, with the "Create a character" link. It guides you step by step and saves each choice on the server: you can close the page and pick up later from the same address.

You can try the wizard without an account. Saving the character needs one: the summary step then offers "Sign in to save", and brings you back to your choices once you are signed in.

## My characters

"Characters" in the main menu lists the characters of your account, the last changed first. A character belongs to the account that saved it: nobody else can change it, roll from its sheet or read its history. When you bring it to a game (see [Creating and joining a game](create-and-join-a-game.md)), the members of that game can read its sheet, but not your notes.

## Quick start: ready-made characters

On a new draft, the first step offers five ready-made characters, from the simplest to play to the most demanding: sturdy soldier (human fighter), raging warrior (half-orc barbarian), silent scout (lightfoot halfling rogue), healing priest (hill dwarf cleric) and arcane scholar (high elf wizard). "Use the …" fills every step with choices that work well together and opens the summary: check the choices, change what you like with the "Change" buttons, give a name and create the character.

## Help at each step

Each step starts with a "Why this step matters" box: what the choice changes for your character, and "Tips for new players" to unfold. Once the class is chosen, the box also gives a suggestion for that class, with the reason:

- **Ability scores**: which abilities the class relies on, and the standard array placed accordingly ("Use the suggested scores").
- **Skills**, **equipment** and **spells**: the options that suit the class ("Choose the suggested …").

A suggestion only fills the step's choices: they stay visible below and you can change them.

## Strongest choice ("meta")

Each step also shows the **strongest choice** for levels 1 to 5, with the reason for each pick. It follows the usual community consensus with the SRD options; every class and species stays playable.

- **Species**: the best species for each class (for example Half-Orc for a barbarian, Rock Gnome for a wizard); once the class is known, "Choose …" picks it.
- **Class**: the classes ranked in three tiers (strongest, strong, solid), and "Apply the strongest … build", which fills every step with the best species, the optimized point buy, skills, equipment and spells, then opens the summary.
- **Ability scores**: an optimizer tries every point-buy split (or every placement of the standard array or of your rolls) and keeps the one with the best modifiers for your class, species bonuses included. It aims at even final scores, where the modifier goes up.
- **Skills**, **equipment** and **spells**: the strongest picks, each with why it is strong.

## The steps

1. **Species**: choose a species, then its subspecies if it has one (for example Elf, then High Elf). Details of the selected option are shown below: ability score bonus, speed, traits.
2. **Class**: hit die, saving throws, proficiencies and available skills.
3. **Background**: skills and equipment it provides.
4. **Ability scores**, with three methods:
   - _Point buy_: each score goes from 8 to 15, the budget is 27 points; the remaining points are shown.
   - _Standard array_: assign 15, 14, 13, 12, 10 and 8.
   - _4d6_: the server rolls four dice six times and keeps the highest three. The roll only happens once.
     Species bonuses are added and the final score and modifier are shown.
5. **Skills**: only the skills offered by the class, and not already granted by the species or background, can be checked. The rogue also chooses their expertise.
6. **Equipment**: the provided equipment, then one option for each choice from the class and background.
7. **Spells**: for spellcasters, the class's cantrips and 1st-level spells.
8. **Summary**: enter a name, choose the subclass if the class takes it at level 1 (cleric, sorcerer, warlock), check the computed statistics and create the character. The "Check your choices" list shows every choice made so far; its "Change" buttons reopen the matching step.

## Moving between steps

The step list at the top shows where you are and what is left:

- ✓ **done**: the step is complete; click it to open it again.
- **!** **to complete**: something is missing; click it to finish it.
- ○ **not available yet**: a step before it is not complete.

"Next" stays disabled while the current step is incomplete, and the message under it says exactly what is missing (for example "Choose 1 more class skill to continue"). Every class skill, cantrip, spell and equipment option must be chosen: nothing is left out by mistake.

Some choices depend on others. Changing the **class** clears the skills, subclass, spells and equipment; changing the **species** or the **background** clears the class skills. A warning says so before you change, and the cleared steps are marked "to complete" afterwards.

The server checks every rule before creating the character. If a problem remains, the "To fix" list tells you what to change.

## Level up

On the character sheet, the "Level up" section offers the next level, up to level 5:

- **Hit points**: the hit die average, or a roll made by the server; the Constitution modifier is added in both cases.
- **Subclass**: at the level where the class chooses it (2 for the wizard, 3 for most classes).
- **Ability Score Improvement** at level 4: +2 to one ability score, or +1 to two ability scores (20 at most).
- **Expertise** (bard at level 3), **new cantrips** and **spells**: the spell list is complete, check the ones you keep.

The server checks the choices against the rules of the new level; if it refuses, the message tells you what to fix. Lost HP stay lost: leveling up only adds the difference in maximum HP.

## Rolling dice from the character sheet

A click (or `Enter`) on a skill, a saving throw, an ability score, initiative or an attack makes the roll; the server rolls the dice and the result is shown with the detail of each die (for example `1d20 [11] + 5 = 16`).

- **Visibility**: public, private (you and the GM) or hidden (only the GM sees the result).
- **Next d20 roll**: _Advantage_ rolls two d20s and keeps the higher one, _Disadvantage_ keeps the lower one. The discarded die is written in parentheses: `2d20kh1 [(4), 11] + 5 = 16`. The choice applies to a single roll, then goes back to _Normal_. It does not apply to damage.
- **Damage**: damage never goes below 0; the detail says so.

## Exporting the character sheet as PDF

The "Export the sheet as PDF" link, under the character's name, downloads their sheet. The PDF is tagged: its text can be selected and a screen reader reads its headings and lists in order. Names from the SRD (spells, items, features) stay as they are in the SRD.

## With the keyboard

- `Tab` and `Shift + Tab` move from one group of options to another; the arrow keys change the option within a group.
- `Space` checks a box.
- After "Next", "Previous", a click in the step list or a "Change" button, focus moves to the step heading, which announces "Step N of 8".
- The step list buttons say their state to screen readers ("2. Class, done").

## Current limitations

- The half-elf (bonuses and skills of your choice) is not offered correctly yet.
- A draft started without an account is accessible to anyone who has its address, until the character is saved. A draft started while signed in is yours alone.
