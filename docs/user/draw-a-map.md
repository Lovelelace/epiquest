# Drawing a map

For the game master. Maps are prepared before the session in the map library of a game, then
placed on its game table. Open "Maps" in the main menu and choose one of the games you run, or
the demo campaign to try the editor without an account. From the GM view of a table, the Map tab
also links to the game's maps.

A map is a grid of squares; one square is 5 feet (1.5 m). It has walls and doors, which block
tokens and the characters' sight, and optionally a picture under the grid.

## First steps

1. Open **Maps** in the main menu and choose the game.
2. Under "New map", give a name ("Goblin Cave") and a size in squares, then choose **Create and
   draw it**. The editor opens with a short guide, "How to draw a map".
3. **Picture** (optional): in "Picture under the grid", send a PNG, JPEG or WebP picture of the
   place, up to 10 MB and 8192 pixels per side. It is stretched over the whole grid: choose **Fit
   the rows to the picture** so that squares stay square.
4. **Walls**: choose the "Walls" tool, then click a square near the edge where the wall goes. A
   click near the right edge of a square puts the wall on its right side. Click again to remove
   it. The outer edge of the map is always closed: walls go on inner edges.
5. **Doors**: choose the "Doors" tool and click an edge: a closed door appears, replacing the wall
   if there was one. Click it again to open or close it.
6. Choose **Save the map**. "Unsaved changes" next to the button says when there is something to
   save; the browser warns before leaving the page with unsaved changes.

On the map, walls are thick dark lines; doors are short bars, amber when closed and dashed when
open. The "Walls" list under the map describes each wall and door in words, with a button to open
or close each door.

## With the keyboard

Everything in the editor works without a mouse. The "Walls and doors from the keyboard" form puts
walls or doors along one side of every square of an area:

1. Enter the start and end squares (columns and rows counted from 1) and the side: top, bottom,
   left or right.
2. Choose "Place walls", "Place closed doors" or "Clear".

Example: from column 4, row 1 to column 4, row 6, right side, builds a six-square wall to the
right of column 4. Each result is announced to screen readers.

## Size and pictures

- "Name and size" changes the name and the size. A smaller size removes the walls and doors left
  outside the map, and says how many.
- A campaign keeps up to 50 maps and 20 pictures. A picture used by a map cannot be deleted:
  choose another picture, or "No picture", first.
- Pictures are re-encoded by the server: their hidden information (like where a photo was taken)
  is removed, and a file that only pretends to be a picture is refused.

## Placing the map on the table

In the GM view of the table, open the **Map** tab, choose the map under "Place a map from the
library" and confirm **Place it on the table**. For everyone:

- the map, its walls, doors and picture replace the previous ones;
- the fog starts over: every square is covered again;
- tokens outside the new map leave the table (and the combat); areas of effect are removed.

The table keeps its own copy: editing the map in the library afterwards does not change the table
until the map is placed again. Save the table first (save points) to come back to the previous
map.

Players never receive the whole picture: the server sends them a copy where every square still in
the fog is painted over.

## Demo in 3 minutes

A script to show the map editor, for example to the jury. Prepare two browser windows: the GM
view of the demo campaign, and its player view (link at the top of the GM view).

1. **The library (30 s).** Open "Maps" in the menu, then "Maps of the demo campaign". Create
   "Old Mill", 12 × 9 squares. The editor
   opens with its guide: point out the three tools: picture, walls, doors.
2. **Walls and a door (60 s).** Choose "Walls" and click along the inner edges to draw a room in a
   corner, three squares by three. Choose "Doors" and click one edge of the room: an amber bar
   appears. Show the "Walls" list: the same walls in words. Then the keyboard form: from column 8,
   row 1 to column 8, row 9, right side, "Place walls": a whole wall at once, announced.
3. **Save (10 s).** "Save the map": "Everything is saved".
4. **On the table (40 s).** In the GM view, Map tab: "Place a map from the library", choose "Old
   Mill", confirm. The player view shows a map entirely in fog.
5. **Automatic fog (40 s).** In the Map tab, "Fog mode": choose "Automatic". The squares the
   characters can see are revealed in both windows; the room behind the closed door stays dark.
   Open the door from the "Walls" list: the room is revealed. Close it again: what was seen stays
   revealed, as players remember it.

With a picture: before step 3, send a picture in "Picture under the grid" and fit the rows to it.
In the player view, only the revealed squares show the picture.
