"use client";

import { campaignSummarySchema, type CampaignSummary } from "@epiquest/schemas";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "@/features/account";
import { DEMO_CAMPAIGN_ID, DEMO_GAME_MASTER_ID } from "@/features/table";
import { apiRequest } from "@/shared/lib/http";
import { mapPaths } from "@/shared/lib/maps";

/** The games whose maps the person may draw: those they run, and the demo campaign. */
export function MapGames() {
  const { state } = useAccount();
  const [games, setGames] = useState<CampaignSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (state.status !== "signed-in") return;
    let isCancelled = false;
    apiRequest(campaignSummarySchema.array(), "/campaigns")
      .then((list) => {
        if (!isCancelled) setGames(list.filter((game) => game.myRole === "gm"));
      })
      .catch(() => {
        if (!isCancelled) setFailed(true);
      });
    return () => {
      isCancelled = true;
    };
  }, [state.status]);

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {state.status !== "signed-in" ? null : failed ? (
        <li role="alert">Your games could not be loaded.</li>
      ) : games === null ? (
        <li>Loading your games…</li>
      ) : games.length === 0 ? (
        <li className="rounded-lg border border-slate-300 p-4">
          You do not run any game yet:{" "}
          <Link href="/games/new" className="text-blue-800 underline">
            create one
          </Link>
          .
        </li>
      ) : (
        games.map((game) => (
          <li key={game.id} className="rounded-lg border border-slate-300 p-4">
            <h2 className="text-lg font-semibold">{game.name}</h2>
            <Link href={mapPaths.library(game.id)} className="text-blue-800 underline">
              Maps of {game.name}
            </Link>
          </li>
        ))
      )}
      {state.status === "signed-out" ? (
        <li className="rounded-lg border border-slate-300 p-4">
          <Link href="/sign-in?next=%2Fmaps" className="text-blue-800 underline">
            Sign in
          </Link>{" "}
          to draw the maps of your games.
        </li>
      ) : null}
      <li className="rounded-lg border border-slate-300 p-4">
        <h2 className="text-lg font-semibold">Demo campaign</h2>
        <p className="text-sm text-slate-700">Open without an account, to try the editor.</p>
        <Link
          href={mapPaths.library(DEMO_CAMPAIGN_ID, DEMO_GAME_MASTER_ID)}
          className="text-blue-800 underline"
        >
          Maps of the demo campaign
        </Link>
      </li>
    </ul>
  );
}
