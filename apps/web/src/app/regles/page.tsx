import type { Metadata } from "next";
import { ComingSoon, menuEntry } from "@/features/navigation";

const entry = menuEntry("/regles");

export const metadata: Metadata = { title: `${entry.label} · EpiQuest` };

export default function RulesPage() {
  return <ComingSoon entry={entry} />;
}
