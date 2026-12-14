import type { Metadata } from "next";
import { ComingSoon, menuEntry } from "@/features/navigation";

const entry = menuEntry("/cartes");

export const metadata: Metadata = { title: `${entry.label} · EpiQuest` };

export default function MapsPage() {
  return <ComingSoon entry={entry} />;
}
