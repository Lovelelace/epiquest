"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSrdEntry, type SrdEntry } from "@/shared/lib/srd";
import { StatBlock } from "./StatBlock";

/** A monster's page: its stat block, loaded from the SRD. */
export function MonsterEntry({ slug }: { slug: string }) {
  const [monster, setMonster] = useState<SrdEntry<"monsters"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSrdEntry("monsters", slug)
      .then(setMonster)
      .catch(() => setError("This monster could not be found."));
  }, [slug]);

  const back = (
    <Link href="/bestiary" className="text-blue-800 underline">
      Back to the bestiary
    </Link>
  );
  if (error) {
    return (
      <div className="grid gap-4">
        <h1 className="text-3xl font-bold">Not found</h1>
        <p role="alert">{error}</p>
        <p>{back}</p>
      </div>
    );
  }
  if (!monster) return <p>Loading…</p>;
  return (
    <div className="grid gap-4">
      <p className="flex flex-wrap gap-4">
        {back}
        <Link href={`/combat?add=${monster.slug}`} className="text-blue-800 underline">
          Add to the combat tracker
        </Link>
      </p>
      <StatBlock monster={monster} />
    </div>
  );
}
