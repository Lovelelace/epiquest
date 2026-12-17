import type { Metadata } from "next";
import { MapEditor } from "@/features/maps";
import { tableIdentityFrom } from "@/features/table";
import { mapPaths } from "@/shared/lib/maps";

export const metadata: Metadata = { title: "Map editor · EpiQuest" };

export default async function MapEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string; mapId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { campaignId, mapId } = await params;
  const demoUserId = tableIdentityFrom(campaignId, await searchParams);
  return (
    <main className="mx-auto grid max-w-7xl gap-4 px-6 py-8">
      <h1 className="text-3xl font-bold">Map editor</h1>
      <MapEditor
        campaignId={campaignId}
        demoUserId={demoUserId}
        mapId={mapId}
        libraryHref={mapPaths.library(campaignId, demoUserId)}
      />
    </main>
  );
}
