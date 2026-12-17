import type { Metadata } from "next";
import { MapGames } from "@/features/maps";
import { menuEntry } from "@/features/navigation";

const entry = menuEntry("/maps");

export const metadata: Metadata = { title: `${entry.label} · EpiQuest` };

export default function MapsPage() {
  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-6 py-12">
      <h1 className="text-3xl font-bold">Maps</h1>
      <p>
        Each game has its own maps, drawn by its GM before the session and placed on the game table
        during it. Choose a game.
      </p>
      <MapGames />
    </main>
  );
}
