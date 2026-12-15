import type { Metadata } from "next";
import { parseRulesQuery, RulesSearch } from "@/features/rules";

export const metadata: Metadata = { title: "Rules · EpiQuest" };

export default async function RulesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <main className="mx-auto grid max-w-4xl gap-6 px-6 py-12">
      <h1 className="text-3xl font-bold">Rules</h1>
      <p>Look up the spells, items and conditions of the SRD 5.1.</p>
      <RulesSearch query={parseRulesQuery(await searchParams)} />
    </main>
  );
}
