import type { Metadata } from "next";
import { ComingSoon } from "@/features/navigation";

export const metadata: Metadata = { title: "Créer une partie · EpiQuest" };

export default function NewCampaignPage() {
  return (
    <ComingSoon
      entry={{
        label: "Créer une partie",
        href: "/parties/nouvelle",
        summary:
          "Créer une campagne, inviter ses joueurs par lien ou par code et ajouter leurs personnages.",
        isAvailable: false,
        issue: 96,
      }}
    />
  );
}
