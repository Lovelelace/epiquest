"use client";

import { DiceRoller, getDiceRolls, postDiceRoll } from "@/features/dice";

/** Full-screen dice roller. Rolls are made by the server. */
export default function DicePage() {
  return (
    <main className="flex h-[calc(100dvh-var(--main-menu-height))] flex-col bg-tavern-night font-body text-parchment-50">
      <header className="flex items-center gap-4 border-b border-tavern-700 px-4 py-2">
        <h1 className="font-display text-xl font-bold text-gold-400">Roll dice</h1>
      </header>
      <div className="min-h-0 flex-1">
        <DiceRoller roll={postDiceRoll} history={getDiceRolls} />
      </div>
    </main>
  );
}
