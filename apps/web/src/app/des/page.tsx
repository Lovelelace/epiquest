"use client";

import { DiceRoller, postDiceRoll } from "@/features/dice";

/** Lanceur de dés autonome. Les jets sont tirés par le serveur. */
export default function DicePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-3xl font-bold">Lancer des dés</h1>
      <div className="mt-6">
        <DiceRoller roll={postDiceRoll} />
      </div>
    </main>
  );
}
