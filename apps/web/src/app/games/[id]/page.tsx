import type { Metadata } from "next";
import { Lobby } from "@/features/games";

export const metadata: Metadata = { title: "Game lobby · EpiQuest" };

export default async function LobbyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Lobby campaignId={id} />;
}
