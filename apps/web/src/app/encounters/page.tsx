import type { Metadata } from "next";
import { EncounterBuilder } from "@/features/encounters";

export const metadata: Metadata = { title: "Encounters · EpiQuest" };

export default function EncountersPage() {
  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-6 py-12">
      <h1 className="text-3xl font-bold">Encounters</h1>
      <p>
        Prepare the fights of your next session: choose SRD monsters, see how difficult the
        encounter is for your party, then place it on the game table in one click.
      </p>
      <EncounterBuilder />
    </main>
  );
}
