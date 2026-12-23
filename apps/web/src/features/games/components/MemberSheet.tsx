"use client";

import type { Character } from "@epiquest/schemas";
import { useEffect, useState } from "react";
import { signInThenBack } from "@/features/account";
import { SheetView } from "@/features/characters";
import { Alert, ButtonLink, PageHeader, TavernPage } from "@/shared/components";
import { ApiError } from "@/shared/lib/http";
import { getMemberCharacter } from "../api";
import { gamesPaths } from "../paths";

type Loaded =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "failed"; message: string }
  | { status: "ready"; character: Character };

/** The character a member brings to the game, to read, for every member of the game. */
export function MemberSheet({
  campaignId,
  userId,
}: {
  campaignId: string;
  userId: string;
}): React.JSX.Element {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  useEffect(() => {
    getMemberCharacter(campaignId, userId)
      .then((character) => setLoaded({ status: "ready", character }))
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) setLoaded({ status: "signed-out" });
        else
          setLoaded({
            status: "failed",
            message: error instanceof ApiError ? error.message : "The sheet could not be loaded.",
          });
      });
  }, [campaignId, userId]);

  const back = { href: gamesPaths.lobby(campaignId), label: "Back to the lobby" };
  if (loaded.status === "ready") {
    const { character } = loaded;
    return (
      <TavernPage>
        <PageHeader back={back} title={character.name}>
          {character.species.name} {character.class.name} {character.level}
          {character.subclass ? ` (${character.subclass.name})` : ""}, {character.background.name}
        </PageHeader>
        <div className="mt-6">
          <SheetView character={character} />
        </div>
      </TavernPage>
    );
  }
  return (
    <TavernPage>
      <PageHeader back={back} title="Character sheet" />
      <div className="mt-6">
        {loaded.status === "loading" ? <p role="status">Loading the sheet…</p> : null}
        {loaded.status === "failed" ? <Alert tone="error" title={loaded.message} /> : null}
        {loaded.status === "signed-out" ? (
          <ButtonLink href={signInThenBack(gamesPaths.memberSheet(campaignId, userId))}>
            Sign in to read this sheet
          </ButtonLink>
        ) : null}
      </div>
    </TavernPage>
  );
}
