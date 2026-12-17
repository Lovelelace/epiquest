"use client";

import { useTableConnection } from "../use-table-connection";
import { GmTable } from "./GmTable";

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
