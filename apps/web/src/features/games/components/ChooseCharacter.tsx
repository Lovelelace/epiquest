"use client";

import type { CharacterSummary } from "@epiquest/schemas";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { describeCharacter, listMyCharacters } from "@/features/characters";
import { Alert, Button, ButtonLink, Card, SelectField } from "@/shared/components";

const NONE = "";

/** The player's own character for this game: one of theirs, or none yet. */
export function ChooseCharacter({
  chosen,
  isBusy,
  onChoose,
}: {
  chosen: CharacterSummary | null;
  isBusy: boolean;
  onChoose: (characterId: string | null, done: string) => void;
}): React.JSX.Element {
  const [characters, setCharacters] = useState<CharacterSummary[] | "loading" | "failed">(
    "loading",
  );

  useEffect(() => {
    listMyCharacters()
      .then(setCharacters)
      .catch(() => setCharacters("failed"));
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = String(new FormData(event.currentTarget).get("characterId") ?? NONE);
    if (id === (chosen?.id ?? NONE)) return;
    const name = Array.isArray(characters) ? characters.find((c) => c.id === id)?.name : undefined;
    onChoose(
      id === NONE ? null : id,
      name === undefined ? "You bring no character for now." : `You play ${name} in this game.`,
    );
  }

  return (
    <Card {...(chosen === null ? { tone: "highlight" as const } : {})}>
      <h2 className="font-display text-lg font-bold text-parchment-50">Your character</h2>
      <p className="mt-2 text-sm text-parchment-300">
        {chosen === null
          ? "Choose who you play. The GM then puts your character on the map, and its token is yours."
          : `You play ${chosen.name}, ${describeCharacter(chosen)}.`}
      </p>
      {characters === "loading" ? (
        <p role="status" className="mt-3 text-sm text-parchment-400">
          Loading your characters…
        </p>
      ) : null}
      {characters === "failed" ? (
        <Alert tone="error" title="Your characters could not be loaded.">
          Reload the page to try again.
        </Alert>
      ) : null}
      {Array.isArray(characters) && characters.length === 0 ? (
        <ButtonLink href="/characters/new" size="sm" className="mt-3">
          Create a character
        </ButtonLink>
      ) : null}
      {Array.isArray(characters) && characters.length > 0 ? (
        <form key={chosen?.id ?? NONE} onSubmit={submit} className="mt-3 grid gap-3">
          <SelectField
            label="Character"
            name="characterId"
            defaultValue={chosen?.id ?? NONE}
            className="max-w-full"
          >
            <option value={NONE}>No character yet</option>
            {characters.map((character) => (
              <option key={character.id} value={character.id}>
                {character.name}, {describeCharacter(character)}
              </option>
            ))}
          </SelectField>
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" size="sm" disabled={isBusy}>
              Save my choice
            </Button>
            <Link href="/characters/new" className="text-sm">
              Create another character
            </Link>
          </div>
        </form>
      ) : null}
    </Card>
  );
}
