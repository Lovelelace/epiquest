# Drawing walls and doors on the map

For the game master, from a campaign's GM view (`/campaigns/<campaign>/gm`), during the game. To
prepare a map in advance, with a picture, see [Drawing a map](draw-a-map.md).

A wall is placed on the edge between two cells. It prevents tokens from crossing it. Players
only see a wall if at least one of the two cells it separates is revealed: the layout of an area
still in the fog stays secret.

## With the mouse

1. In the tool rail on the left of the map, choose "Walls".
2. Click in a cell, near the edge where you want the wall. A click near the right edge places
   the wall on the right side of the cell.
3. Click again at the same spot to remove the wall.

Go back to the "Fog" tool to reveal or cover cells by clicking.

## Doors

A door sits on an edge like a wall. Closed, it blocks tokens like a wall; open, it lets them
through. Players see a door, and whether it is open, on the same terms as a wall, but only the GM
opens and closes it.

On the map, a door is a short thick bar: filled amber when closed, hollow and dashed when open.

1. In the tool rail, choose "Doors".
2. Click near an edge: a closed door is placed there, replacing the wall if there was one.
3. Click again at the same spot to open the door, and once more to close it.

To remove a door, use the "Walls" tool on it.

## With the keyboard

In the panel on the right, open the "Map" tab: its "Walls" form places a line of walls at once:

1. Enter the start cell and the end cell (columns and rows counted from 1).
2. Choose the side of the cells: top, bottom, left or right.
3. Confirm with "Place walls", or use "Remove walls" or "Place closed doors".

Example: from column 3, row 2 to column 3, row 6, right side, builds a five-cell vertical wall
to the right of column 3.

The result is announced to screen readers. The "Walls" list, in the same "Map" tab, describes
each wall and door in text; each door has an "Open" or "Close" button.

## Moving a token near a wall

A token cannot step through a wall or a closed door: the server refuses and the message "A wall
blocks this move." is shown. To enter a room, go through an opening or open its door.

## Current limitations

- Players cannot open doors themselves: they ask the GM.
- No automatic fog yet: walls and closed doors do not hide what is behind them, the GM reveals
  cells by hand.
