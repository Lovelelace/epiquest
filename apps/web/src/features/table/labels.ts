import type { CellSide } from "@epiquest/rules";
import type { HealthStatus, PlayerTokenHealth, TokenKind, Wall } from "@epiquest/schemas";

/** Libellés français de la table (CODE-08 : en attendant un système de traduction). */
export const TOKEN_KIND_LABELS: Record<TokenKind, string> = {
  character: "Personnage",
  creature: "Créature",
  object: "Objet",
};

export const HEALTH_STATUS_LABELS: Record<HealthStatus, string> = {
  unharmed: "Indemne",
  wounded: "Blessé",
  bloodied: "En sang",
  down: "À terre",
};

/** Position lisible par un humain : colonnes et lignes comptées à partir de 1. */
export function describePosition(position: { column: number; row: number }): string {
  return `colonne ${position.column + 1}, ligne ${position.row + 1}`;
}

export function describeHealth(health: PlayerTokenHealth | null): string {
  if (health === null) return "—";
  if (health.type === "exact") return `${health.current} / ${health.maximum} PV`;
  return HEALTH_STATUS_LABELS[health.status];
}

/** Initiales affichées sur un jeton de la carte. */
export function tokenInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

export const CELL_SIDE_LABELS: Record<CellSide, string> = {
  north: "Haut",
  south: "Bas",
  west: "Gauche",
  east: "Droite",
};

/** Mur lisible par un humain : les deux cases qu'il sépare, comptées à partir de 1. */
export function describeWall(wall: Wall): string {
  if (wall.orientation === "vertical") {
    return `entre les colonnes ${wall.column} et ${wall.column + 1}, ligne ${wall.row + 1}`;
  }
  return `entre les lignes ${wall.row} et ${wall.row + 1}, colonne ${wall.column + 1}`;
}
