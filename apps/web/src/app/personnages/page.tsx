import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Personnages · EpiQuest" };

export default function CharactersPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-bold">Personnages</h1>
      <p className="mt-6">
        <Link
          href="/personnages/nouveau"
          className="rounded bg-slate-900 px-4 py-2 font-semibold text-white"
        >
          Créer un personnage
        </Link>
      </p>
      <h2 className="mt-10 text-2xl font-bold">Mes personnages</h2>
      {/* TODO(#94): lister les personnages du compte connecté. */}
      <p className="mt-4">
        La liste de vos personnages arrivera avec les comptes utilisateurs. En attendant, gardez
        l&apos;adresse de la fiche affichée à la fin de la création.
      </p>
    </main>
  );
}
