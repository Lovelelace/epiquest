import type { Metadata } from "next";
import Link from "next/link";
import { MapLibrary } from "@/features/maps";
import { tableIdentityFrom } from "@/features/table";

export const metadata: Metadata = { title: "Maps · EpiQuest" };

export default async function CampaignMapsPage({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { campaignId } = await params;
  const demoUserId = tableIdentityFrom(campaignId, await searchParams);
  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-6 py-12">
      <h1 className="text-3xl font-bold">Maps of the game</h1>
      <p>
        Draw the places of your adventure before the session: walls and doors block movement and
        sight, a picture can go under the grid. Then place a map from the game table, in the Map tab
        of the GM view.
      </p>
      <p>
        <Link href="/maps" className="text-blue-800 underline">
          Other games
        </Link>
      </p>
      <MapLibrary campaignId={campaignId} demoUserId={demoUserId} />
    </main>
  );
}
