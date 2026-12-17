"use client";

import type { PlayerTableView } from "@epiquest/schemas";
import { useEffect, useRef, useState } from "react";
import { tableBackgroundUrl } from "@/shared/lib/maps";
import { describeChanges } from "../announcements";
import { useLoadedImage } from "../use-loaded-image";
import { useTableConnection } from "../use-table-connection";
import { PlayerTable } from "./PlayerTable";

/** Number of announcements kept in the `aria-live` region. */
const MAX_ANNOUNCEMENTS = 5;

/** Player view connected to the server: the campaign's `players` room, and its dice rolls. */
export function PlayerTableScreen({
  campaignId,
  demoUserId,
}: {
  campaignId: string;
  /** The demo user at the demo table; a real game uses the session. */
  demoUserId: string | undefined;
}) {
  const { status, refusal, snapshot, pings, send } = useTableConnection({
    campaignId,
    demoUserId,
    audience: "players",
  });
  const version = snapshot?.map.background?.version ?? null;
  const backgroundUrl = useLoadedImage(
    version === null ? null : tableBackgroundUrl(campaignId, demoUserId, version),
  );
  const [announcements, setAnnouncements] = useState<string[]>([]);
  const previous = useRef<PlayerTableView | null>(null);

  useEffect(() => {
    if (snapshot === null || snapshot === previous.current) return;
    const messages = describeChanges(previous.current, snapshot);
    previous.current = snapshot;
    if (messages.length > 0)
      setAnnouncements((current) => [...current, ...messages].slice(-MAX_ANNOUNCEMENTS));
  }, [snapshot]);

  return (
    <PlayerTable
      view={snapshot}
      status={status}
      refusal={refusal}
      announcements={announcements}
      send={send}
      pings={pings}
      backgroundUrl={backgroundUrl}
    />
  );
}
