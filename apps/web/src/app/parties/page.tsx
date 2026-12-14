import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_CAMPAIGN_ID } from "@/features/table";

export const metadata: Metadata = { title: "Parties · EpiQuest" };

// TODO(#96): lister les campagnes de l'utilisateur au lieu de la seule campagne de démonstration.
const CAMPAIGNS = [{ id: DEMO_CAMPAIGN_ID, name: "Campagne de démonstration" }];

export default function CampaignsPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-bold">Parties</h1>
      <p className="mt-6">
        <Link
          href="/parties/nouvelle"
          className="rounded bg-slate-900 px-4 py-2 font-semibold text-white"
        >
          Créer une partie
        </Link>
      </p>
      <h2 className="mt-10 text-2xl font-bold">Mes campagnes</h2>
      <ul className="mt-4 space-y-4">
        {CAMPAIGNS.map((campaign) => {
          const base = `/campagnes/${encodeURIComponent(campaign.id)}`;
          return (
            <li key={campaign.id} className="rounded-lg border border-slate-300 p-4">
              <h3 className="text-lg font-semibold">{campaign.name}</h3>
              <ul className="mt-2 flex flex-wrap gap-4">
                <li>
                  <Link href={`${base}/mj`} className="text-blue-800 underline">
                    Ouvrir la table (vue MJ)
                  </Link>
                </li>
                <li>
                  <Link href={`${base}/joueurs`} className="text-blue-800 underline">
                    Ouvrir la vue joueurs
                  </Link>
                </li>
              </ul>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
