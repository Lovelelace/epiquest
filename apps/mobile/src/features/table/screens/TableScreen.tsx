import {
  describeArea,
  describeCombat,
  describeWall,
  type PlayerTableView,
  wallKind,
} from "@epiquest/schemas";
import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams } from "expo-router";
import {
  Alert,
  Body,
  LoadError,
  Card,
  Disclosure,
  Screen,
  SectionTitle,
  Title,
} from "../../../shared/components";
import { RequireAccount, useAccount } from "../../account";
import { MapView } from "../components/MapView";
import { TokenList } from "../components/TokenList";
import { useMapCamera } from "../use-map-camera";
import { type TableStatus, usePlayerTable } from "../use-player-table";

/** The game table, as a player sees it: the live map, and the same in words under it. */
export default function TableScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useAccount();
  if (state.status === "signed-in") return <LiveTable key={state.account.id} campaignId={id} />;
  return (
    <Screen hasHeader>
      <RequireAccount reason="Sign in to join the table.">{() => null}</RequireAccount>
    </Screen>
  );
}

function LiveTable({ campaignId }: { campaignId: string }): React.JSX.Element {
  // Watching the game is not touching the phone: it must not lock itself meanwhile.
  useKeepAwake();
  const { status, refusal, view, retry } = usePlayerTable(campaignId);

  if (view) return <TableView view={view} status={status} />;
  return (
    <Screen hasHeader>
      {refusal === null ? (
        <Alert title={status === "connecting" ? "Loading the table…" : STATUS_TEXT[status]} />
      ) : (
        <LoadError message={refusal} onRetry={retry} />
      )}
    </Screen>
  );
}

function TableView({
  view,
  status,
}: {
  view: PlayerTableView;
  status: TableStatus;
}): React.JSX.Element {
  const { map, tokens, combat, templates, revealedCells } = view;
  const camera = useMapCamera(map.columns, map.rows);
  return (
    <Screen
      hasHeader
      top={<MapView view={view} camera={camera} />}
      footer={status === "live" ? null : <Alert title={STATUS_TEXT[status]} />}
    >
      <Title>{map.name}</Title>
      {revealedCells.length === 0 ? <Alert title="The GM has not revealed the map yet." /> : null}
      {combat ? (
        <Card>
          <SectionTitle>Combat</SectionTitle>
          <Body>{describeCombat(combat, tokens)}</Body>
        </Card>
      ) : null}
      <TokenList
        tokens={tokens}
        actingTokenId={combat?.currentTokenId ?? null}
        onShow={camera.showCell}
      />
      <Details
        label="Areas of effect"
        lines={templates.map((area) => `${area.label}: ${describeArea(area)}`)}
      />
      <Details
        label="Walls and doors"
        lines={map.walls.map((wall) => `${wallKind(wall)} ${describeWall(wall)}`)}
      />
    </Screen>
  );
}

/** What else the map shows, in words (A11Y-11). Nothing when there is none. */
function Details({
  label,
  lines,
}: {
  label: string;
  lines: readonly string[];
}): React.JSX.Element | null {
  if (lines.length === 0) return null;
  return (
    <Disclosure label={`${label} (${lines.length})`}>
      {lines.map((line, index) => (
        <Body key={`${index} ${line}`}>{line}</Body>
      ))}
    </Disclosure>
  );
}

const STATUS_TEXT: Record<TableStatus, string> = {
  connecting: "Connecting to the table…",
  live: "Connected to the table.",
  reconnecting: "Connection lost: trying again…",
  refused: "You no longer have access to this table.",
};
