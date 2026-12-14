import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_CAMPAIGN_ID } from "@/features/table";

export const metadata: Metadata = { title: "Games · EpiQuest" };

// TODO(#96): list the user's campaigns instead of only the demo campaign.
const CAMPAIGNS = [{ id: DEMO_CAMPAIGN_ID, name: "Demo campaign" }];

export default function CampaignsPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-bold">Games</h1>
      <p className="mt-6">
        <Link href="/games/new" className="rounded bg-slate-900 px-4 py-2 font-semibold text-white">
          Create a game
        </Link>
      </p>
      <h2 className="mt-10 text-2xl font-bold">My campaigns</h2>
      <ul className="mt-4 space-y-4">
        {CAMPAIGNS.map((campaign) => {
          const base = `/campaigns/${encodeURIComponent(campaign.id)}`;
          return (
            <li key={campaign.id} className="rounded-lg border border-slate-300 p-4">
              <h3 className="text-lg font-semibold">{campaign.name}</h3>
              <ul className="mt-2 flex flex-wrap gap-4">
                <li>
                  <Link href={`${base}/gm`} className="text-blue-800 underline">
                    Open the table (GM view)
                  </Link>
                </li>
                <li>
                  <Link href={`${base}/players`} className="text-blue-800 underline">
                    Open the player view
                  </Link>
                </li>
              </ul>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
