import type { Metadata } from "next";
import { BestiarySearch, parseBestiaryQuery } from "@/features/bestiary";

export const metadata: Metadata = { title: "Bestiary · EpiQuest" };

export default async function BestiaryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-6 py-12">
      <h1 className="text-3xl font-bold">Bestiary</h1>
      <p>Search the SRD 5.1 monsters by name, type, size or challenge rating.</p>
      <BestiarySearch query={parseBestiaryQuery(await searchParams)} />
    </main>
  );
}
