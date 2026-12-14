import type { Metadata } from "next";
import { ComingSoon, menuEntry } from "@/features/navigation";

const entry = menuEntry("/connexion");

export const metadata: Metadata = { title: `${entry.label} · EpiQuest` };

export default function SignInPage() {
  return <ComingSoon entry={entry} />;
}
