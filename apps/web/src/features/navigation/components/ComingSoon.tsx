import Link from "next/link";
import { issueUrl, type MenuEntry } from "../menu-entries";

/** Page d'une feature pas encore faite : ce qu'elle fera et l'issue qui la suit. */
export function ComingSoon({ entry }: { entry: MenuEntry }): React.JSX.Element {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold">{entry.label}</h1>
      <p className="mt-2 inline-block rounded bg-amber-100 px-2 py-1 text-sm font-semibold text-amber-900">
        Bientôt disponible
      </p>
      <p className="mt-6 text-lg">{entry.summary}</p>
      {entry.issue === undefined ? null : (
        <p className="mt-4">
          Le travail est suivi dans{" "}
          <a href={issueUrl(entry.issue)} className="text-blue-800 underline">
            l&apos;issue #{entry.issue}
          </a>
          .
        </p>
      )}
      <p className="mt-8">
        <Link href="/" className="text-blue-800 underline">
          Retour à l&apos;accueil
        </Link>
      </p>
    </main>
  );
}
