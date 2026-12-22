import type { CellSide } from "@epiquest/rules";
import type { HealthStatus, PlayerTokenHealth, TokenKind, Wall } from "@epiquest/schemas";

/** English labels for the table (CODE-08: until there is a translation system). */
export const TOKEN_KIND_LABELS: Record<TokenKind, string> = {
  character: "Character",
  creature: "Creature",
  object: "Object",
};

export const HEALTH_STATUS_LABELS: Record<HealthStatus, string> = {
  unharmed: "Unharmed",
  wounded: "Wounded",
  bloodied: "Bloodied",
  down: "Down",
};

/** Human-readable position: columns and rows counted from 1. */
export function describePosition(position: { column: number; row: number }): string {
  return `column ${position.column + 1}, row ${position.row + 1}`;
}

export function describeHealth(health: PlayerTokenHealth | null): string {
  if (health === null) return "—";
  if (health.type === "exact") return `${health.current} / ${health.maximum} HP`;
  return HEALTH_STATUS_LABELS[health.status];
}

/** Initials shown on a map token. */
export function tokenInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

export const CELL_SIDE_LABELS: Record<CellSide, string> = {
  north: "Top",
  south: "Bottom",
  west: "Left",
  east: "Right",
};

/** Human-readable wall: the two cells it separates, counted from 1. */
export function describeWall(wall: Wall): string {
  if (wall.orientation === "vertical") {
    return `between columns ${wall.column} and ${wall.column + 1}, row ${wall.row + 1}`;
  }
  return `between rows ${wall.row} and ${wall.row + 1}, column ${wall.column + 1}`;
}

/** "Wall", "Closed door" or "Open door". */
export function wallKind(wall: Wall): string {
  if (wall.door === undefined) return "Wall";
  return wall.door.isOpen ? "Open door" : "Closed door";
}

/** "Prone", "Exhaustion"… */
export function conditionLabel(condition: string): string {
  return condition.charAt(0).toUpperCase() + condition.slice(1);
}

/** "Prone, poisoned" or "—". */
export function describeConditions(conditions: readonly string[]): string {
  if (conditions.length === 0) return "—";
  return conditions
    .map((condition, index) => (index === 0 ? conditionLabel(condition) : condition))
    .join(", ");
}

/** What players' approximate statuses mean on a health bar. */
const STATUS_VITALITY = { unharmed: 1, wounded: 0.75, bloodied: 0.4, down: 0 } as const;

/** Share of hit points left (0 to 1) for a token's health bar; `null` without hit points. */
export function vitalityOf(
  health:
    | { current: number; maximum: number }
    | { type: "exact"; current: number; maximum: number }
    | { type: "approximate"; status: keyof typeof STATUS_VITALITY }
    | null,
): number | null {
  if (health === null) return null;
  if ("type" in health && health.type === "approximate") return STATUS_VITALITY[health.status];
  const { current, maximum } = health as { current: number; maximum: number };
  return maximum <= 0 ? null : current / maximum;
}
