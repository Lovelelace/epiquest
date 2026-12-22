/** A player of the game, to whom the GM may give a token. */
export interface TablePlayer {
  id: string;
  name: string;
  /** The character they chose in the lobby; the demo players have none. */
  character?: { id: string; name: string } | null;
}

/** The demo game's players: the demo users the server knows. */
export const DEMO_PLAYERS: readonly TablePlayer[] = [
  { id: "demo-player-1", name: "Player 1" },
  { id: "demo-player-2", name: "Player 2" },
];
