import Link from "next/link";
import { ACCOUNT_ENTRIES, MENU_ENTRIES, type MenuEntry } from "@/features/navigation";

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
          Bientôt disponible
        </p>
      )}
      <p className="mt-2">{entry.summary}</p>
    </li>
  );
}

export default function HomePage() {
  const [signIn, signUp] = ACCOUNT_ENTRIES;
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-bold">EpiQuest</h1>
      <p className="mt-4 text-lg">
        Table de jeu de rôle virtuelle compatible 5e édition : préparez vos parties, créez vos
        personnages et jouez ensemble, le MJ gardant toujours la main.
      </p>
      {signIn && signUp ? (
        <p className="mt-6 flex flex-wrap gap-3">
          <Link
            href={signUp.href}
            className="rounded bg-slate-900 px-4 py-2 font-semibold text-white"
          >
            {signUp.label}
          </Link>
          <Link
            href={signIn.href}
            className="rounded border border-slate-900 px-4 py-2 font-semibold"
          >
            {signIn.label}
          </Link>
        </p>
      ) : null}
      <h2 className="mt-12 text-2xl font-bold">Que voulez-vous faire ?</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MENU_ENTRIES.map((entry) => (
          <SectionCard key={entry.href} entry={entry} />
        ))}
      </ul>
    </main>
  );
}
