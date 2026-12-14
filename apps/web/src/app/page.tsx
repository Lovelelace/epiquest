import Link from "next/link";
import { AccountActions } from "@/features/account";
import { MENU_ENTRIES, type MenuEntry } from "@/features/navigation";

function SectionCard({ entry }: { entry: MenuEntry }) {
  return (
    <li className="rounded-lg border border-slate-300 p-4">
      <h3 className="text-lg font-semibold">
        <Link href={entry.href} className="text-blue-800 underline">
          {entry.label}
        </Link>
      </h3>
      {entry.isAvailable ? null : (
        <p className="mt-1 inline-block rounded bg-amber-100 px-2 text-sm font-semibold text-amber-900">
          Coming soon
        </p>
      )}
      <p className="mt-2">{entry.summary}</p>
    </li>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-bold">EpiQuest</h1>
      <p className="mt-4 text-lg">
        A virtual tabletop for 5th edition role-playing games: prepare your games, create your
        characters and play together, with the GM always in control.
      </p>
      <AccountActions />
      <h2 className="mt-12 text-2xl font-bold">What would you like to do?</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MENU_ENTRIES.map((entry) => (
          <SectionCard key={entry.href} entry={entry} />
        ))}
      </ul>
    </main>
  );
}
