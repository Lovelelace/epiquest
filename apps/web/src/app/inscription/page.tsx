import type { Metadata } from "next";
import { ComingSoon, menuEntry } from "@/features/navigation";

const entry = menuEntry("/inscription");

export const metadata: Metadata = { title: `${entry.label} · EpiQuest` };

export default function SignUpPage() {
  return <ComingSoon entry={entry} />;
}
