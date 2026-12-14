import type { Metadata } from "next";
import { ComingSoon, menuEntry } from "@/features/navigation";

const entry = menuEntry("/combat");

export const metadata: Metadata = { title: `${entry.label} · EpiQuest` };

export default function CombatPage() {
  return <ComingSoon entry={entry} />;
}
