import Link from "next/link";
import { issueUrl, type MenuEntry } from "../menu-entries";

/** Page of a feature that is not built yet: what it will do and the issue that tracks it. */
export function ComingSoon({ entry }: { entry: MenuEntry }): React.JSX.Element {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold">{entry.label}</h1>
      <p className="mt-2 inline-block rounded bg-amber-100 px-2 py-1 text-sm font-semibold text-amber-900">
        Coming soon
      </p>
      <p className="mt-6 text-lg">{entry.summary}</p>
      {entry.issue === undefined ? null : (
        <p className="mt-4">
          The work is tracked in{" "}
          <a href={issueUrl(entry.issue)} className="text-blue-800 underline">
            issue #{entry.issue}
          </a>
          .
        </p>
      )}
      <p className="mt-8">
        <Link href="/" className="text-blue-800 underline">
          Back to home
        </Link>
      </p>
    </main>
  );
}
