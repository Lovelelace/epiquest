"use client";

import { useMemo } from "react";
import { mapLibrary, mapPaths } from "@/shared/lib/maps";
import { useTableConnection } from "../use-table-connection";
import { GmTable, type TableMapLibrary } from "./GmTable";

/** GM view connected to the server: the campaign's `gm` room. */
export function GmTableScreen({
  campaignId,
  demoUserId,
  playersViewHref,
}: {
  campaignId: string;
  /** The demo user at the demo table; a real game uses the session. */
  demoUserId: string | undefined;
  playersViewHref: string;
}) {
  const { status, refusal, snapshot, pings, send } = useTableConnection({
    campaignId,
    demoUserId,
    audience: "gm",
  });
  const library = useMemo((): TableMapLibrary => {
    const maps = mapLibrary(campaignId, demoUserId);
    return {
      list: maps.list,
      imageUrl: maps.imageUrl,
      href: mapPaths.library(campaignId, demoUserId),
    };
  }, [campaignId, demoUserId]);
  return (
    <GmTable
      state={snapshot}
      status={status}
      refusal={refusal}
      playersViewHref={playersViewHref}
      send={send}
      pings={pings}
      library={library}
    />
  );
}
