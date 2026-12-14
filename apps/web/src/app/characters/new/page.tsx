"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createDraft } from "@/features/characters/api";

/** Creates a draft on the server, then opens the wizard. */
export default function NewCharacterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    createDraft()
      .then((draft) => router.replace(`/characters/drafts/${draft.id}`))
      .catch(() => setError("Could not start character creation. Please try again later."));
  }, [router]);

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-3xl font-bold">New character</h1>
      {error ? <p role="alert">{error}</p> : <p role="status">Preparing the draft…</p>}
    </main>
  );
}
