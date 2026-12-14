import type { Metadata } from "next";
import { ComingSoon, menuEntry } from "@/features/navigation";

const entry = menuEntry("/rencontres");

export const metadata: Metadata = { title: `${entry.label} · EpiQuest` };

export default function EncountersPage() {
  return <ComingSoon entry={entry} />;
}
