"use client";

import {
  createCampaignRequestSchema,
  DEFAULT_CAMPAIGN_PLAYERS,
  MAX_CAMPAIGN_DESCRIPTION_LENGTH,
  MAX_CAMPAIGN_NAME_LENGTH,
  MAX_CAMPAIGN_PLAYERS,
  MIN_CAMPAIGN_PLAYERS,
} from "@epiquest/schemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signInThenBack, useAccount } from "@/features/account";
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  cardClasses,
  CheckboxField,
  PageHeader,
  SectionTitle,
  SelectField,
  TavernPage,
  TextAreaField,
  TextField,
} from "@/shared/components";
import { ApiError } from "@/shared/lib/http";
import { createGame } from "../api";
import { gamesPaths } from "../paths";

export const PLAYER_COUNTS = Array.from(
  { length: MAX_CAMPAIGN_PLAYERS - MIN_CAMPAIGN_PLAYERS + 1 },
  (_, index) => MIN_CAMPAIGN_PLAYERS + index,
);

/** "Create a game": its settings, then straight to its lobby. */
export function NewGamePage(): React.JSX.Element {
  const { state } = useAccount();
  return (
    <TavernPage width="narrow">
      <PageHeader back={{ href: gamesPaths.list, label: "Back to my games" }} title="Create a game">
        You will be its GM. You can change these settings later in the lobby.
      </PageHeader>
      {state.status === "signed-in" ? <NewGameForm /> : null}
      {state.status === "signed-out" ? (
        <Card className="mt-6">
          <SectionTitle>Sign in to create a game</SectionTitle>
          <div className="mt-4">
            <ButtonLink href={signInThenBack(gamesPaths.create)}>Sign in</ButtonLink>
          </div>
        </Card>
      ) : null}
    </TavernPage>
  );
}

function NewGameForm(): React.JSX.Element {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(DEFAULT_CAMPAIGN_PLAYERS);
  const [playersMoveTokens, setPlayersMoveTokens] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = createCampaignRequestSchema.safeParse({
      name,
      description,
      maxPlayers,
      playersMoveTokens,
    });
    if (!parsed.success) {
      setNameError(`Give the game a name, ${MAX_CAMPAIGN_NAME_LENGTH} characters at most.`);
      return;
    }
    setNameError(undefined);
    setFailure(undefined);
    setIsSubmitting(true);
    try {
      const game = await createGame(parsed.data);
      router.push(gamesPaths.lobby(game.id));
    } catch (error) {
      setFailure(error instanceof ApiError ? error.message : "Could not create the game.");
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className={`${cardClasses()} mt-6 grid gap-5`}>
      {failure ? <Alert tone="error" title={failure} /> : null}
      <TextField
        label="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={MAX_CAMPAIGN_NAME_LENGTH}
        hint={`${MAX_CAMPAIGN_NAME_LENGTH} characters at most.`}
        error={nameError}
        required
      />
      <TextAreaField
        label="Description (optional)"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        maxLength={MAX_CAMPAIGN_DESCRIPTION_LENGTH}
      />
      <SelectField
        label="Maximum players"
        value={maxPlayers}
        onChange={(event) => setMaxPlayers(Number(event.target.value))}
        hint={`The GM is not counted. From ${MIN_CAMPAIGN_PLAYERS} to ${MAX_CAMPAIGN_PLAYERS}.`}
      >
        {PLAYER_COUNTS.map((count) => (
          <option key={count} value={count}>
            {count}
          </option>
        ))}
      </SelectField>
      <CheckboxField
        label="Players move their own token"
        hint="Players then walk the tokens you give them at the table, within their speed."
        checked={playersMoveTokens}
        onChange={(event) => setPlayersMoveTokens(event.target.checked)}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating…" : "Create the game"}
        </Button>
        <Link href={gamesPaths.list}>Cancel</Link>
      </div>
    </form>
  );
}
