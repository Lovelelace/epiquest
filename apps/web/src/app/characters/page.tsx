import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Characters · EpiQuest" };

export default function CharactersPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-bold">Characters</h1>
      <p className="mt-6">
        <Link
          href="/characters/new"
          className="rounded bg-slate-900 px-4 py-2 font-semibold text-white"
        >
          Create a character
        </Link>
      </p>
      <h2 className="mt-10 text-2xl font-bold">My characters</h2>
      {/* TODO(#94): list the signed-in account's characters. */}
      <p className="mt-4">
        Your character list will arrive with user accounts. In the meantime, keep the character
        sheet address shown at the end of character creation.
      </p>
    </main>
  );
}
