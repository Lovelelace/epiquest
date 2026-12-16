import type { Metadata } from "next";
import { PlayerTableScreen, tableIdentityFrom } from "@/features/table";

export const metadata: Metadata = { title: "Player view · EpiQuest" };

export default async function PlayersPage({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { campaignId } = await params;
  return (
    <PlayerTableScreen
      campaignId={campaignId}
      demoUserId={tableIdentityFrom(campaignId, await searchParams)}
    />
  );
}
