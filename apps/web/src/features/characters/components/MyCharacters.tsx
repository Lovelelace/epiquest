"use client";

import { describeCharacter } from "@epiquest/character-guide";
import type { CharacterSummary } from "@epiquest/schemas";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { signInThenBack, signUpThenBack, useAccount } from "@/features/account";
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  cardClasses,
  PageHeader,
  SectionTitle,
  TavernPage,
} from "@/shared/components";
import { listMyCharacters } from "../api";

type Characters =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; characters: CharacterSummary[] };

/** "Characters": the account's characters, and creating one, also without an account. */
export function MyCharacters(): React.JSX.Element {
  const { state } = useAccount();
  return (
    <TavernPage>
      <PageHeader eyebrow="Your heroes" title="Characters" />
      <div className="mt-6">
        <ButtonLink href="/characters/new">Create a character</ButtonLink>
      </div>
      {state.status === "signed-in" ? <CharacterList /> : null}
      {state.status === "signed-out" ? (
        <Card className="mt-8">
          <SectionTitle>Sign in to see your characters</SectionTitle>
          <p className="mt-2 text-parchment-300">
            You can prepare a character without an account. Saving it, and finding it here later,
            needs one.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <ButtonLink href={signInThenBack("/characters")} variant="secondary">
              Sign in
            </ButtonLink>
            <Link href={signUpThenBack("/characters")}>Create an account</Link>
          </div>
        </Card>
      ) : null}
    </TavernPage>
  );
}

function CharacterList(): React.JSX.Element {
  const [list, setList] = useState<Characters>({ status: "loading" });

  const load = useCallback(() => {
    setList({ status: "loading" });
    listMyCharacters()
      .then((characters) => setList({ status: "ready", characters }))
      .catch(() => setList({ status: "failed" }));
  }, []);
  useEffect(load, [load]);

  return (
    <section aria-labelledby="my-characters" className="mt-10">
      <SectionTitle id="my-characters">My characters</SectionTitle>
      {list.status === "loading" ? (
        <p role="status" className="mt-4 text-parchment-400">
          Loading your characters…
        </p>
      ) : null}
      {list.status === "failed" ? (
        <div className="mt-4 grid justify-items-start gap-3">
          <Alert tone="error" title="Your characters could not be loaded.">
            Check your connection, then try again.
          </Alert>
          <Button variant="quiet" size="sm" onClick={load}>
            Try again
          </Button>
        </div>
      ) : null}
      {list.status === "ready" && list.characters.length === 0 ? (
        <p className="mt-4 text-parchment-300">You have no character yet. Create your first one.</p>
      ) : null}
      {list.status === "ready" && list.characters.length > 0 ? (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {list.characters.map((character) => (
            <li key={character.id} className={cardClasses()}>
              <h3 className="font-display text-xl font-bold text-parchment-50">{character.name}</h3>
              <p className="mt-1 text-parchment-300">{describeCharacter(character)}</p>
              <p className="mt-4">
                <ButtonLink
                  href={`/characters/${character.id}`}
                  size="sm"
                  aria-label={`Open the sheet of ${character.name}`}
                >
                  Open the sheet
                </ButtonLink>
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
