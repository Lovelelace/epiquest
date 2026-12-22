import type { PlayerTableView } from "../table.js";

/** A small table as players see it: Lyra and a goblin in a clearing, for the tests. */
export const playerView: PlayerTableView = {
  campaignId: "5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c",
  revision: 3,
  map: {
    name: "Ruined Clearing",
    columns: 4,
    rows: 3,
    walls: [{ orientation: "vertical", column: 1, row: 0 }],
    background: null,
  },
  tokens: [
    {
      id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e1",
      name: "Lyra",
      kind: "character",
      position: { column: 0, row: 0 },
      health: { type: "exact", current: 9, maximum: 12 },
      conditions: [],
      isMine: false,
      movement: null,
    },
    {
      id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e3",
      name: "Goblin Scout",
      kind: "creature",
      position: { column: 1, row: 1 },
      health: { type: "approximate", status: "bloodied" },
      conditions: [],
      isMine: false,
      movement: null,
    },
  ],
  revealedCells: [
    { column: 0, row: 0 },
    { column: 1, row: 0 },
    { column: 0, row: 1 },
    { column: 1, row: 1 },
  ],
  rolls: [
    {
      id: "d4d4d4d4-0000-4000-8000-000000000001",
      label: "Lyra's attack",
      expression: "1d20 + 5",
      total: 19,
      groups: [
        {
          count: 1,
          sides: 20,
          rolls: [14],
          rerolledFrom: [null],
          kept: [true],
          subtotal: 14,
          span: { start: 0, end: 4 },
        },
      ],
      detail: "1d20 [14] + 5 = 19",
      author: { id: "demo-player-1", name: "Player 1" },
      rolledAt: "2026-11-24T12:00:00.000Z",
    },
  ],
  combat: null,
  chat: [],
  templates: [],
  handouts: [],
  playersMoveTokens: false,
};
