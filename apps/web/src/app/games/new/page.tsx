import type { Metadata } from "next";
import { ComingSoon } from "@/features/navigation";

export const metadata: Metadata = { title: "Create a game · EpiQuest" };

export default function NewCampaignPage() {
  return (
    <ComingSoon
      entry={{
        label: "Create a game",
        href: "/games/new",
        summary: "Create a campaign, invite players by link or code, and add their characters.",
        isAvailable: false,
        issue: 96,
      }}
    />
  );
}
