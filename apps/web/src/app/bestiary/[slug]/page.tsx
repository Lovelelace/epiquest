import type { Metadata } from "next";
import { MonsterEntry } from "@/features/bestiary";

export const metadata: Metadata = { title: "Bestiary · EpiQuest" };

export default async function MonsterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <MonsterEntry slug={slug} />
    </main>
  );
}
