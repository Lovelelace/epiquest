import { wallOnSide, type CellSide } from "@epiquest/rules";
import { tableStateSchema, type GridPosition, type TableState, type Wall } from "@epiquest/schemas";
import { DEMO_CAMPAIGN_ID, DEMO_USERS } from "./campaign-membership.js";

/** Area revealed at the start: the entrance to the clearing, top left. */
const INITIAL_REVEALED_COLUMNS = 5;
const INITIAL_REVEALED_ROWS = 4;

function revealedRectangle(columns: number, rows: number): GridPosition[] {
  return Array.from({ length: columns * rows }, (_, index) => ({
    column: index % columns,
    row: Math.floor(index / columns),
  }));
}

/** Walls along one side of several cells. */
function wallsAlong(side: CellSide, cells: readonly GridPosition[]): Wall[] {
  return cells.map((cell) => wallOnSide(cell, side));
}

const cellsInColumn = (column: number, rows: readonly number[]): GridPosition[] =>
  rows.map((row) => ({ column, row }));
const cellsInRow = (row: number, columns: readonly number[]): GridPosition[] =>
  columns.map((column) => ({ column, row }));

/**
 * Demo walls: a low wall at the edge of the revealed area, which players see from the start, and
 * the ruins where the goblin boss hides (columns 9 to 11 and rows 6 to 8 counting from 1, entrance
 * to the west, its door open), in the fog and so absent from the player view until they are
 * revealed.
 */
const DEMO_WALLS: Wall[] = [
  ...wallsAlong("east", cellsInColumn(4, [1, 2])),
  ...wallsAlong("north", cellsInRow(5, [8, 9, 10])),
  ...wallsAlong("south", cellsInRow(7, [8, 9, 10])),
  ...wallsAlong("west", cellsInColumn(8, [5, 7])),
  ...wallsAlong("east", cellsInColumn(10, [5, 6, 7])),
  { ...wallOnSide({ column: 8, row: 6 }, "west"), door: { isOpen: true } },
];

/**
 * Demo table, until the map editor exists.
 * It deliberately contains hidden information (hidden token, creature in the fog, GM notes)
 * to show the filtering of the player view.
 */
export function createDemoTableState(): TableState {
  return tableStateSchema.parse({
    campaignId: DEMO_CAMPAIGN_ID,
    revision: 0,
    map: { name: "Ruins Clearing", columns: 12, rows: 9, walls: DEMO_WALLS },
    tokens: [
      {
        id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e1",
        name: "Lyra",
        kind: "character",
        ownerId: DEMO_USERS.firstPlayer,
        position: { column: 1, row: 1 },
        isVisibleToPlayers: true,
        hitPoints: { current: 12, maximum: 12 },
        armorClass: 15,
        initiativeBonus: 3,
        // SRD ability scores, plus proficiency where the class or stat block gives it.
        saves: { str: 0, dex: 5, con: 1, int: 2, wis: 1, cha: 0 },
        attacks: [
          { name: "Shortbow", attackBonus: 5, damage: "1d6 + 3", damageType: "piercing" },
          { name: "Shortsword", attackBonus: 5, damage: "1d6 + 3", damageType: "piercing" },
        ],
      },
      {
        id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e2",
        name: "Brann",
        kind: "character",
        ownerId: DEMO_USERS.secondPlayer,
        speed: 25,
        position: { column: 2, row: 2 },
        isVisibleToPlayers: true,
        hitPoints: { current: 14, maximum: 14 },
        armorClass: 18,
        initiativeBonus: 0,
        // SRD ability scores, plus proficiency where the class or stat block gives it.
        saves: { str: 5, dex: 0, con: 4, int: -1, wis: 1, cha: 0 },
        attacks: [
          { name: "Warhammer", attackBonus: 5, damage: "1d8 + 3", damageType: "bludgeoning" },
        ],
      },
      {
        id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e3",
        name: "Goblin Scout",
        kind: "creature",
        position: { column: 4, row: 2 },
        isVisibleToPlayers: true,
        hitPoints: { current: 7, maximum: 7 },
        monster: "goblin",
        armorClass: 15,
        initiativeBonus: 2,
        // SRD ability scores, plus proficiency where the class or stat block gives it.
        saves: { str: -1, dex: 2, con: 0, int: 0, wis: -1, cha: -1 },
        attacks: [
          { name: "Scimitar", attackBonus: 4, damage: "1d6 + 2", damageType: "slashing" },
          { name: "Shortbow", attackBonus: 4, damage: "1d6 + 2", damageType: "piercing" },
        ],
        gmNotes: "Flees north as soon as it drops below 3 HP.",
      },
      {
        id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e4",
        name: "Goblin Boss",
        kind: "creature",
        position: { column: 9, row: 6 },
        isVisibleToPlayers: false,
        hitPoints: { current: 21, maximum: 21 },
        monster: null,
        armorClass: 17,
        initiativeBonus: 2,
        // SRD ability scores, plus proficiency where the class or stat block gives it.
        saves: { str: 0, dex: 2, con: 0, int: 0, wis: -1, cha: 0 },
        attacks: [
          { name: "Scimitar", attackBonus: 4, damage: "1d6 + 2", damageType: "slashing" },
          { name: "Javelin", attackBonus: 2, damage: "1d6", damageType: "piercing" },
        ],
        gmNotes: "Hiding behind the ruins, attacks on the second round.",
      },
      {
        id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e5",
        name: "Wolf",
        kind: "creature",
        position: { column: 7, row: 3 },
        isVisibleToPlayers: true,
        hitPoints: { current: 11, maximum: 11 },
        monster: "wolf",
        armorClass: 13,
        initiativeBonus: 2,
        // SRD ability scores, plus proficiency where the class or stat block gives it.
        saves: { str: 1, dex: 2, con: 1, int: -4, wis: 1, cha: -2 },
        attacks: [{ name: "Bite", attackBonus: 4, damage: "2d4 + 2", damageType: "piercing" }],
      },
      {
        id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e6",
        name: "Chest",
        kind: "object",
        position: { column: 3, row: 0 },
        isVisibleToPlayers: true,
        hitPoints: null,
        gmNotes: "Trapped: poisoned needle, DC 13 to spot it.",
      },
    ],
    revealedCells: revealedRectangle(INITIAL_REVEALED_COLUMNS, INITIAL_REVEALED_ROWS),
    rolls: [],
  });
}
