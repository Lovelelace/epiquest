"use client";

import { useTableConnection } from "../use-table-connection";
import { GmTable } from "./GmTable";

/** GM view connected to the server: the campaign's `gm` room. */
export function GmTableScreen({
  campaignId,
  userId,
  playersViewHref,
}: {
  campaignId: string;
  userId: string;
  playersViewHref: string;
}) {
  const { status, refusal, snapshot, pings, send } = useTableConnection({
    campaignId,
    userId,
    audience: "gm",
  });
  return (
    <GmTable
      state={snapshot}
      status={status}
      refusal={refusal}
      playersViewHref={playersViewHref}
      send={send}
      pings={pings}
    />
  );
}
