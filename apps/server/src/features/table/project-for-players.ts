import { cellsAlongWall } from "@epiquest/rules";
import type {
  GridPosition,
  HealthStatus,
  HitPoints,
  PlayerRoll,
  PlayerTableView,
  PlayerToken,
  PlayerTokenHealth,
  TableRoll,
  TableState,
  TableToken,
  Wall,
} from "@epiquest/schemas";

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
 * - GM notes, and creatures' exact HP (replaced by an approximate status);
 * - the GM's secret rolls;
 * - walls with neither of their two cells revealed: the layout of an area in the fog does not
 *   leak (ADR 0004).
 *
 * `viewerId` is the player who will see it: their own tokens (given by the GM) are always shown
 * to them, hidden or in the fog, with their exact HP and their movement left. Nobody else's
 * ownership is ever sent: other tokens only say `isMine: false`.
 */
export function projectForPlayers(state: TableState, viewerId?: string): PlayerTableView {
  const revealed = new Set(state.revealedCells.map(cellKey));
  return {
    campaignId: state.campaignId,
    revision: state.revision,
    map: {
      name: state.map.name,
      columns: state.map.columns,
      rows: state.map.rows,
      walls: state.map.walls.filter((wall) => isWallSeen(wall, revealed)).map(copyWall),
    },
    tokens: state.tokens
      .filter((token) => isOwnedBy(token, viewerId) || isTokenVisibleToPlayers(token, revealed))
      .map((token) => projectToken(token, isOwnedBy(token, viewerId))),
    revealedCells: state.revealedCells.map(copyPosition),
    rolls: state.rolls.filter((roll) => roll.visibility === "public").map(projectRoll),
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

function isWallSeen(wall: Wall, revealed: ReadonlySet<string>): boolean {
  return cellsAlongWall(wall).some((cell) => revealed.has(cellKey(cell)));
}

function copyWall(wall: Wall): Wall {
  return { orientation: wall.orientation, column: wall.column, row: wall.row };
}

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
    isMine,
    movement: isMine ? { speed: token.speed, used: token.movementUsed } : null,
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
