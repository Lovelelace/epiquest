import { cellsAlongWall } from "@epiquest/rules";
import { movementLeft } from "./table-actions.js";
import type {
  GridPosition,
  HealthStatus,
  HitPoints,
  PlayerCombat,
  PlayerRoll,
  PlayerMapBackground,
  PlayerTableView,
  PlayerToken,
  PlayerTokenHealth,
  TableCombat,
  TableRoll,
  TableState,
  TableToken,
  Wall,
} from "@epiquest/schemas";
import { backgroundVersion } from "./table-maps.js";

/** A creature is "bloodied" at half its maximum HP or less (5e convention). */
const BLOODIED_RATIO = 0.5;

/**
 * The only function that builds what players see of the table (SEC-09).
 *
 * Everything is hidden by default (SEC-10): each field sent is copied explicitly, never by
 * spreading the GM's object. Removed:
 * - tokens marked as hidden;
 * - creatures and objects placed on an unrevealed cell (player characters stay visible: the
 *   party knows where it is);
 * - GM notes, Armor Class, attacks and sheet links, and creatures' exact HP (replaced by an approximate status);
 * - the GM's secret rolls, the whispers to the GM, the hidden areas of effect and the journal
 *   entries not shared;
 * - combatants whose token players cannot see, and whose turn it is while such a combatant acts;
 * - walls and doors with neither of their two cells revealed: the layout of an area in the fog
 *   does not leak (ADR 0004).
 *
 * `viewerId` is the player who will see it: the tokens the GM gave them are always shown to them,
 * hidden or in the fog, with their exact HP and their movement left. Nobody learns whose another
 * token is: every other token only says `isMine: false`.
 */
export function projectForPlayers(
  state: TableState,
  viewerId?: string,
  playersMoveTokens = false,
): PlayerTableView {
  const revealed = new Set(state.revealedCells.map(cellKey));
  const isSeen = (token: TableToken) =>
    isOwnedBy(token, viewerId) || isTokenVisibleToPlayers(token, revealed);
  return {
    campaignId: state.campaignId,
    revision: state.revision,
    map: {
      name: state.map.name,
      columns: state.map.columns,
      rows: state.map.rows,
      walls: state.map.walls.filter((wall) => isWallSeen(wall, revealed)).map(copyWall),
      background: backgroundOf(state),
    },
    tokens: state.tokens
      .filter(isSeen)
      .map((token) => projectToken(token, isOwnedBy(token, viewerId))),
    revealedCells: state.revealedCells.map(copyPosition),
    rolls: state.rolls.filter((roll) => roll.visibility === "public").map(projectRoll),
    handouts: state.handouts
      .filter((handout) => handout.isShared)
      .map((handout) => ({ id: handout.id, title: handout.title, body: handout.body })),
    templates: state.templates
      .filter((template) => template.isVisibleToPlayers)
      .map((template) => ({
        id: template.id,
        label: template.label,
        shape: template.shape,
        origin: { ...template.origin },
        toward: { ...template.toward },
        size: template.size,
      })),
    chat: state.chat
      .filter((message) => message.to === "everyone")
      .map((message) => ({
        id: message.id,
        author: { ...message.author },
        speaker: message.speaker,
        text: message.text,
        sentAt: message.sentAt,
      })),
    combat: state.combat === null ? null : projectCombat(state, state.combat, isSeen),
    playersMoveTokens,
  };
}

function projectCombat(
  state: TableState,
  combat: TableCombat,
  isSeen: (token: TableToken) => boolean,
): PlayerCombat {
  const seen = new Set(state.tokens.filter(isSeen).map((token) => token.id));
  return {
    round: combat.round,
    currentTokenId:
      combat.currentTokenId !== null && seen.has(combat.currentTokenId)
        ? combat.currentTokenId
        : null,
    combatants: combat.combatants
      .filter((combatant) => seen.has(combatant.tokenId))
      .map((combatant) => ({ tokenId: combatant.tokenId, initiative: combatant.initiative })),
  };
}

/** Approximate health status: what a character can guess by looking at the creature. */
export function healthStatusOf(hitPoints: HitPoints): HealthStatus {
  if (hitPoints.current === 0) return "down";
  if (hitPoints.current >= hitPoints.maximum) return "unharmed";
  if (hitPoints.current <= hitPoints.maximum * BLOODIED_RATIO) return "bloodied";
  return "wounded";
}

function isTokenVisibleToPlayers(token: TableToken, revealed: ReadonlySet<string>): boolean {
  if (!token.isVisibleToPlayers) return false;
  return token.kind === "character" || revealed.has(cellKey(token.position));
}

function backgroundOf(state: TableState): PlayerMapBackground | null {
  const version = backgroundVersion(state.map, state.revealedCells);
  return version === null ? null : { version };
}

function isWallSeen(wall: Wall, revealed: ReadonlySet<string>): boolean {
  return cellsAlongWall(wall).some((cell) => revealed.has(cellKey(cell)));
}

function copyWall(wall: Wall): Wall {
  const edge = { orientation: wall.orientation, column: wall.column, row: wall.row };
  return wall.door === undefined ? edge : { ...edge, door: { isOpen: wall.door.isOpen } };
}

/** Whether the GM gave the token to the viewer. */
function isOwnedBy(token: TableToken, viewerId: string | undefined): boolean {
  return viewerId !== undefined && token.ownerId === viewerId;
}

function projectToken(token: TableToken, isMine: boolean): PlayerToken {
  return {
    id: token.id,
    name: token.name,
    kind: token.kind,
    position: copyPosition(token.position),
    health: projectHealth(token, isMine),
    conditions: [...token.conditions],
    isMine,
    movement: isMine ? { speed: token.speed, left: movementLeft(token) } : null,
  };
}

function projectHealth(token: TableToken, isMine: boolean): PlayerTokenHealth | null {
  if (token.hitPoints === null) return null;
  if (isMine || token.kind === "character") {
    return { type: "exact", current: token.hitPoints.current, maximum: token.hitPoints.maximum };
  }
  return { type: "approximate", status: healthStatusOf(token.hitPoints) };
}

function projectRoll(roll: TableRoll): PlayerRoll {
  return {
    id: roll.id,
    label: roll.label,
    expression: roll.expression,
    total: roll.total,
    groups: roll.groups.map((group) => ({
      ...group,
      rolls: [...group.rolls],
      rerolledFrom: [...group.rerolledFrom],
      kept: [...group.kept],
      span: { ...group.span },
    })),
    detail: roll.detail,
    author: { id: roll.author.id, name: roll.author.name },
    rolledAt: roll.rolledAt,
  };
}

function copyPosition(position: GridPosition): GridPosition {
  return { column: position.column, row: position.row };
}

function cellKey(position: GridPosition): string {
  return `${position.column}:${position.row}`;
}
