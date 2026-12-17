import type { Metadata } from "next";
import { GmTableScreen, playersViewHref, tableIdentityFrom } from "@/features/table";

export const metadata: Metadata = { title: "GM view · EpiQuest" };

export default async function GameMasterPage({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { campaignId } = await params;
  const demoUserId = tableIdentityFrom(campaignId, await searchParams);
  return (
    <GmTableScreen
      campaignId={campaignId}
      demoUserId={demoUserId}
      playersViewHref={playersViewHref(campaignId, demoUserId)}
    />
  );
}
