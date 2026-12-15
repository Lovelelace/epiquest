import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RuleEntry, RULE_TYPES, type RuleType } from "@/features/rules";

export const metadata: Metadata = { title: "Rules · EpiQuest" };

function isRuleType(value: string): value is RuleType {
  return (RULE_TYPES as readonly string[]).includes(value);
}

export default async function RuleEntryPage({
  params,
}: {
  params: Promise<{ type: string; slug: string }>;
}) {
  const { type, slug } = await params;
  if (!isRuleType(type)) notFound();
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <RuleEntry type={type} slug={slug} />
    </main>
  );
}
