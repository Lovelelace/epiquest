import type { Metadata } from "next";
import { ComingSoon, menuEntry } from "@/features/navigation";

const entry = menuEntry("/bestiary");

export const metadata: Metadata = { title: `${entry.label} · EpiQuest` };

export default function BestiaryPage() {
  return <ComingSoon entry={entry} />;
}
