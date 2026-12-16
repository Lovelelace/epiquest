import type { Metadata } from "next";
import { JoinInvitation } from "@/features/games";

export const metadata: Metadata = { title: "Invitation · EpiQuest" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <JoinInvitation code={code} />;
}
