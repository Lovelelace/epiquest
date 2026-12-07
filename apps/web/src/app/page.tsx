import Link from "next/link";
import { DEMO_CAMPAIGN_ID } from "@/features/table";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold">EpiQuest</h1>
      <p className="mt-4 text-lg">
        Table de jeu de rôle virtuelle compatible 5e édition. Le produit est en construction.
      </p>
      <ul className="mt-6 space-y-2">
        <li>
          <Link href="/personnages/nouveau" className="text-blue-800 underline">
            Créer un personnage
          </Link>
        </li>
        <li>
          <Link href="/des" className="text-blue-800 underline">
            Lancer des dés
          </Link>
        </li>
        <li>
          <Link href={`/campagnes/${DEMO_CAMPAIGN_ID}/mj`} className="text-blue-800 underline">
            Ouvrir la table de démonstration (vue MJ)
          </Link>
        </li>
      </ul>
    </main>
  );
}
