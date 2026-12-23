import type { Metadata } from "next";
import { MemberSheet } from "@/features/games";

export const metadata: Metadata = { title: "Character sheet · EpiQuest" };

export default async function MemberSheetPage({
  params,
}: {
  params: Promise<{ id: string; userId: string }>;
}) {
  const { id, userId } = await params;
  return <MemberSheet campaignId={id} userId={userId} />;
}
