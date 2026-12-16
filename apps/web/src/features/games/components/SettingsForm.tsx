"use client";

import {
  MAX_CAMPAIGN_DESCRIPTION_LENGTH,
  MAX_CAMPAIGN_NAME_LENGTH,
  MAX_CAMPAIGN_PLAYERS,
  updateCampaignRequestSchema,
  type Campaign,
} from "@epiquest/schemas";
import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  cardClasses,
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/shared/components";
import { ApiError } from "@/shared/lib/http";
import { updateGame } from "../api";

/** The GM's settings form. The player limit cannot go below the players already in. */
export function SettingsForm({
  game,
  playerCount,
  onSaved,
}: {
  game: Campaign;
  playerCount: number;
  onSaved: () => void;
}): React.JSX.Element {
  const [name, setName] = useState(game.name);
  const [description, setDescription] = useState(game.description);
  const [maxPlayers, setMaxPlayers] = useState(game.maxPlayers);
  const [playersMoveTokens, setPlayersMoveTokens] = useState(game.playersMoveTokens);
  const [nameError, setNameError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [saved, setSaved] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const lowest = Math.max(1, playerCount);
  const counts = Array.from({ length: MAX_CAMPAIGN_PLAYERS - lowest + 1 }, (_, i) => lowest + i);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = updateCampaignRequestSchema.safeParse({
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
    setSaved("");
    setIsSaving(true);
    try {
      await updateGame(game.id, parsed.data);
      setSaved("Saved.");
      onSaved();
    } catch (error) {
      setFailure(error instanceof ApiError ? error.message : "Could not save the settings.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className={`${cardClasses()} mt-3 grid gap-5`}>
      {failure ? <Alert tone="error" title={failure} /> : null}
      <TextField
        label="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={MAX_CAMPAIGN_NAME_LENGTH}
        error={nameError}
        required
      />
      <TextAreaField
        label="Description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        maxLength={MAX_CAMPAIGN_DESCRIPTION_LENGTH}
      />
      <SelectField
        label="Maximum players"
        value={maxPlayers}
        onChange={(event) => setMaxPlayers(Number(event.target.value))}
        hint={
          playerCount > 0
            ? `Not below the ${playerCount} ${playerCount === 1 ? "player" : "players"} already in the game.`
            : "The GM is not counted."
        }
      >
        {counts.map((count) => (
          <option key={count} value={count}>
            {count}
          </option>
        ))}
      </SelectField>
      <CheckboxField
        label="Players move their own token"
        checked={playersMoveTokens}
        onChange={(event) => setPlayersMoveTokens(event.target.checked)}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save the settings"}
        </Button>
        <span role="status" className="text-sm text-success-300">
          {saved}
        </span>
      </div>
    </form>
  );
}

/** The settings as a player sees them. */
export function SettingsSummary({ game }: { game: Campaign }): React.JSX.Element {
  return (
    <>
      <dl
        className={`${cardClasses("sunken")} mt-3 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2`}
      >
        <dt className="font-semibold text-parchment-200">Maximum players</dt>
        <dd>{game.maxPlayers}</dd>
        <dt className="font-semibold text-parchment-200">Players move their own token</dt>
        <dd>{game.playersMoveTokens ? "Yes" : "No"}</dd>
      </dl>
      <p className="mt-2 text-sm text-parchment-400">Only the GM changes the settings.</p>
    </>
  );
}
