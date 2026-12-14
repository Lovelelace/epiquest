# Drawing walls on the map

For the game master, from a campaign's GM view (`/campaigns/<campaign>/gm`).

A wall is placed on the edge between two cells. It prevents tokens from crossing it. Players
only see a wall if at least one of the two cells it separates is revealed: the layout of an area
still in the fog stays secret.

## With the mouse

1. Above the map, in "A click on the map", choose "Places or removes the wall on the nearest
   side".
2. Click in a cell, near the edge where you want the wall. A click near the right edge places
   the wall on the right side of the cell.
3. Click again at the same spot to remove the wall.

Go back to "Reveals or covers the cell" to manage the fog by clicking.

## With the keyboard

In the GM controls, the "Walls" form places a line of walls at once:

1. Enter the start cell and the end cell (columns and rows counted from 1).
2. Choose the side of the cells: top, bottom, left or right.
3. Confirm with "Place walls", or use "Remove walls".

Example: from column 3, row 2 to column 3, row 6, right side, builds a five-cell vertical wall
to the right of column 3.

The result is announced to screen readers. The "Walls" list, under the tokens table, describes
each wall in text.

## Moving a token near a wall

A token cannot step through a wall: the server refuses and the message "A wall blocks this
move." is shown. To enter a room, go through an opening.

## Current limitations

- Walls are lost when the server restarts: maps are not saved in the database yet.
- No doors or line of sight yet: walls do not hide what is behind them yet.
