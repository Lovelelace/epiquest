"use client";

import Link from "next/link";
import { DiceRoller, getDiceRolls, postDiceRoll } from "@/features/dice";

/** Lanceur de dés en plein écran. Les jets sont tirés par le serveur. */
export default function DicePage() {
  return (
    <main className="flex h-dvh flex-col bg-[#15181d] text-slate-50">
      <header className="flex items-center gap-4 border-b border-slate-800 px-4 py-2">
        <Link href="/" className="text-amber-300 underline-offset-4 hover:underline">
          Accueil
        </Link>
        <h1 className="font-serif text-xl font-semibold">Lancer des dés</h1>
      </header>
      <div className="min-h-0 flex-1">
        <DiceRoller roll={postDiceRoll} history={getDiceRolls} />
      </div>
    </main>
  );
}
