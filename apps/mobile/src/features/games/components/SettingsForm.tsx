import {
  type Campaign,
  type CreateCampaignRequest,
  createCampaignRequestSchema,
  DEFAULT_CAMPAIGN_PLAYERS,
  MAX_CAMPAIGN_DESCRIPTION_LENGTH,
  MAX_CAMPAIGN_NAME_LENGTH,
  MAX_CAMPAIGN_PLAYERS,
  MIN_CAMPAIGN_PLAYERS,
} from "@epiquest/schemas";
import { useState } from "react";
import { errorMessage } from "../../../shared/api";
import { Alert, Button, Card, Checkbox, Stepper, TextField } from "../../../shared/components";

/** The settings of a new game, or of `game`, whose player limit stays above its players. */
export function SettingsForm({
  game,
  playerCount = 0,
  submitLabel,
  onSubmit,
}: {
  game?: Campaign;
  playerCount?: number;
  submitLabel: string;
  onSubmit: (settings: CreateCampaignRequest) => Promise<unknown>;
}): React.JSX.Element {
  const [name, setName] = useState(game?.name ?? "");
  const [description, setDescription] = useState(game?.description ?? "");
  const [maxPlayers, setMaxPlayers] = useState(game?.maxPlayers ?? DEFAULT_CAMPAIGN_PLAYERS);
  const [playersMoveTokens, setPlayersMoveTokens] = useState(game?.playersMoveTokens ?? false);
  const [nameError, setNameError] = useState<string>();
  const [failure, setFailure] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function submit() {
    const parsed = createCampaignRequestSchema.safeParse({
      name,
      description,
      maxPlayers,
      playersMoveTokens,
    });
    setFailure("");
    // The other fields cannot be out of bounds.
    setNameError(parsed.success ? undefined : "Give the game a name.");
    if (!parsed.success) return;
    setIsSaving(true);
    try {
      await onSubmit(parsed.data);
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        maxLength={MAX_CAMPAIGN_NAME_LENGTH}
        error={nameError}
      />
      <TextField
        label="Description"
        hint="Optional."
        value={description}
        onChangeText={setDescription}
        maxLength={MAX_CAMPAIGN_DESCRIPTION_LENGTH}
        multiline
      />
      <Stepper
        label="Maximum players"
        name="the maximum number of players"
        value={maxPlayers}
        min={Math.max(MIN_CAMPAIGN_PLAYERS, playerCount)}
        max={MAX_CAMPAIGN_PLAYERS}
        onChange={setMaxPlayers}
      />
      <Checkbox
        label="Players move their own token"
        description="At the table. You can change it later."
        isChecked={playersMoveTokens}
        onChange={setPlayersMoveTokens}
      />
      {failure ? <Alert tone="error" title={failure} /> : null}
      <Button
        label={isSaving ? "Saving…" : submitLabel}
        busy={isSaving}
        onPress={() => void submit()}
      />
    </Card>
  );
}
