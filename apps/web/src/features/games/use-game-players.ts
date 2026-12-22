"use client";

import { useCallback, useEffect, useState } from "react";
import { getGame } from "./api";
import { useLobbyUpdates } from "./use-lobby-updates";

/** A player of a game: their account and display name. */
export interface GamePlayer {
  id: string;
  name: string;
}

/**
 * The game's players (not its GM), kept up to date as people join or leave: for the table, which
 * gives them tokens (ARCH-14). `null`: no game (the demo has its own players). Empty while loading
 * or if the game cannot be read.
 */
export function useGamePlayers(campaignId: string | null): GamePlayer[] {
  const [players, setPlayers] = useState<GamePlayer[]>([]);

  const load = useCallback(() => {
    if (campaignId === null) return;
    getGame(campaignId)
      .then((game) =>
        setPlayers(
          game.members
            .filter((member) => member.role === "player")
            .map((member) => ({ id: member.userId, name: member.displayName })),
        ),
      )
      .catch(() => setPlayers([]));
  }, [campaignId]);

  useEffect(load, [load]);
  useLobbyUpdates(campaignId, load);
  return players;
}
