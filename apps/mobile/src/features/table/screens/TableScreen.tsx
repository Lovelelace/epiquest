import {
  describeArea,
  describeCombat,
  describeWall,
  type DiceRoll,
  type GridPosition,
  type PlayerTableView,
  TABLE_EVENTS,
  wallKind,
} from "@epiquest/schemas";
import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import type { ScrollView } from "react-native";
import {
  Alert,
  Body,
  LoadError,
  Disclosure,
  Screen,
  Tabs,
  Title,
} from "../../../shared/components";
import { RequireAccount, useAccount } from "../../account";
import { DiceRoller, RollButton, useDiceRoller } from "../../dice";
import { MapView } from "../components/MapView";
import { MyTokens } from "../components/MyTokens";
import { RollLog } from "../components/RollLog";
import { TokenList } from "../components/TokenList";
import { TurnOrder } from "../components/TurnOrder";
import { useMapCamera } from "../use-map-camera";
import { type SendToTable, type TableStatus, usePlayerTable } from "../use-player-table";
import { useWalk, type Walk } from "../use-walk";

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
  const { status, refusal, view, send, retry } = usePlayerTable(campaignId);

  if (view) return <TableView view={view} status={status} send={send} />;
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

type Tab = "map" | "combat" | "dice";
const TABS = [
  { value: "map", label: "Map" },
  { value: "combat", label: "Combat" },
  { value: "dice", label: "Dice" },
] as const satisfies readonly { value: Tab; label: string }[];

function TableView({
  view,
  status,
  send,
}: {
  view: PlayerTableView;
  status: TableStatus;
  send: SendToTable;
}): React.JSX.Element {
  const [tab, setTab] = useState<Tab>("map");
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const camera = useMapCamera(view.map.columns, view.map.rows);
  const walk = useWalk(view, send);
  const roller = useDiceRoller((expression) => rollAtTable(send, expression));
  const actingId = view.combat?.currentTokenId ?? null;
  const acting = view.tokens.find((token) => token.isMine && token.id === actingId);

  function change(next: Tab) {
    setTab(next);
    // The dice were read: coming back to them does not throw them again.
    roller.clear();
    walk.select(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <Screen
      hasHeader
      scrollRef={scroll}
      top={
        <>
          <Tabs tabs={TABS} value={tab} onChange={change} />
          {/* The dice take the whole screen: their tray would be too small beside the map. */}
          {tab === "dice" ? null : <MapView view={view} camera={camera} walk={walk} />}
        </>
      }
      footer={
        status !== "live" ? (
          <Alert title={STATUS_TEXT[status]} />
        ) : tab === "dice" ? (
          <RollButton
            roller={roller}
            onPress={() => {
              scroll.current?.scrollTo({ y: 0 });
              void roller.launch();
            }}
          />
        ) : walk.message ? (
          <Alert title={walk.message} />
        ) : null
      }
    >
      {acting ? <Alert tone="success" title={`Your turn: ${acting.name}.`} /> : null}
      {tab === "map" ? <MapInWords view={view} walk={walk} onShow={camera.showCell} /> : null}
      {tab === "combat" ? <TurnOrder view={view} onShow={camera.showCell} /> : null}
      {tab === "dice" ? (
        <>
          <Body tone="muted">Everyone at the table sees your rolls.</Body>
          <DiceRoller roller={roller} />
          <RollLog rolls={view.rolls} />
        </>
      ) : null}
    </Screen>
  );
}

/** Rolls the player's dice at the table: public, and signed with their name by the server. */
async function rollAtTable(send: SendToTable, expression: string): Promise<DiceRoll> {
  const { roll } = await send(TABLE_EVENTS.playerRoll, { label: "Dice roll", expression });
  if (!roll) throw new Error("Roll accepted without a result.");
  return roll;
}

function MapInWords({
  view,
  walk,
  onShow,
}: {
  view: PlayerTableView;
  walk: Walk;
  onShow: (position: GridPosition) => void;
}): React.JSX.Element {
  const { map, tokens, combat, templates, revealedCells } = view;
  return (
    <>
      <Title>{map.name}</Title>
      {revealedCells.length === 0 ? <Alert title="The GM has not revealed the map yet." /> : null}
      {combat ? <Body>{describeCombat(combat, tokens)}</Body> : null}
      <MyTokens view={view} walk={walk} />
      <TokenList tokens={tokens} actingTokenId={combat?.currentTokenId ?? null} onShow={onShow} />
      <Details
        label="Areas of effect"
        lines={templates.map((area) => `${area.label}: ${describeArea(area)}`)}
      />
      <Details
        label="Walls and doors"
        lines={map.walls.map((wall) => `${wallKind(wall)} ${describeWall(wall)}`)}
      />
    </>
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
