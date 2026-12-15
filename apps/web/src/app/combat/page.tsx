import type { Metadata } from "next";
import { CombatTracker } from "@/features/combat";

export const metadata: Metadata = { title: "Combat · EpiQuest" };

export default async function CombatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { add } = await searchParams;
  const monster = typeof add === "string" && /^[a-z0-9-]{1,100}$/.test(add) ? add : undefined;
  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-6 py-12">
      <h1 className="text-3xl font-bold">Combat</h1>
      <p>
        Track initiative, turns, hit points and conditions. You stay in control: nothing changes
        unless you do it. The fight is kept in this browser.
      </p>
      <CombatTracker {...(monster ? { addMonster: monster } : {})} />
    </main>
  );
}
