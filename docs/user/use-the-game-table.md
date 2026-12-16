# Using the game table

The game table is where a session is played. Everyone opens it from the game's lobby (see
`create-and-join-a-game.md`): "Open the table" for the GM, "Join the table" for a player. You
need to be signed in and a member of the game; the demo game opens without an account. A new
game starts on a blank map. The table is saved after every action: you find it as you left it.

If the GM removes you from the game, or you hand over the GM role, the table says so and stops
updating.

## Layout

- **Top bar**: on a table, the main menu shrinks to a slim bar so the map gets the screen. "Back
  to games" leaves the table; the "Menu" button opens the full menu.
- **Table header**: the view's name, the connection status ("Connected, syncing live"), and for
  the GM a link that opens the player view in a second window.
- **Tool rail** (GM only), on the left: what a click on the map does. "Fog" reveals or covers
  the cell; "Walls" places or removes the wall on the nearest side of the cell.
- **Map**, in the middle: it grows to fill the screen, with square cells.
- **Panel**, on the right, in tabs:
  - **Rolls**: roll the dice and read the roll log. The GM chooses whether a roll is public or
    secret.
  - **Tokens**: every token with its type, position and hit points. The GM also sees the hidden
    tokens and their notes, and moves tokens or changes their hit points from here.
  - **Map** (GM only): the list of walls, and forms to reveal or cover the fog and to place
    walls over an area.

"Hide the panel" gives the whole width to the map; "Show the panel" brings it back.

## Rolling dice

In the "Rolls" tab, "Open the dice tray" opens the 3D dice tray over the map. Choose the dice,
then "Roll the dice": the server rolls them and the result shows up in the roll log of everyone
who can see it. "Close", or the Escape key, closes the tray.

## With the keyboard

Everything on the table works with the keyboard alone:

- In the panel, the arrow keys move from one tab to the next, Home and End go to the first and
  the last tab, and Tab goes into the tab's content.
- In the "Tokens" tab, the arrow keys move the selected token while a move button has focus.
- In the "Map" tab, the "Fog" and "Walls" forms do what a click on the map does, over a whole
  area. See [Drawing walls on the map](draw-walls.md).

The map itself is a picture for screen readers: its text equivalent is the token table and the
wall list.
