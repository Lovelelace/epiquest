import {
  cellsOf,
  type PlayerTableView,
  type PlayerToken,
  tokenInitials,
  vitalityOf,
  type Wall,
} from "@epiquest/schemas";
import { memo } from "react";
import { Circle, G, Line, Path, Rect, Text } from "react-native-svg";
import { colors, fonts } from "../../../shared/theme";
import { cellsPath, fogPath, gridPath, UNIT } from "../map-shapes";

/**
 * The map as the players see it, in `UNIT`s per cell. Purely visual: `TokenList` and the lists
 * under it say the same in words (A11Y-11). It does not depend on the zoom, so that moving the
 * map never computes it again.
 */
export const MapDrawing = memo(function MapDrawing({
  view,
  hasPicture,
  selectedId,
  reachable,
}: {
  view: PlayerTableView;
  /** Whether the map's picture shows under the drawing: the revealed cells let it through. */
  hasPicture: boolean;
  /** The player's token about to walk, and where it can go. */
  selectedId: string | null;
  reachable: ReadonlyMap<string, number> | null;
}) {
  const { map, revealedCells, tokens, templates, combat } = view;
  return (
    <>
      {hasPicture ? null : (
        <Rect width={map.columns * UNIT} height={map.rows * UNIT} fill={colors["map-revealed"]} />
      )}
      <Path
        d={fogPath(map.columns, map.rows, revealedCells)}
        fill={colors["tavern-night"]}
        // Neighboring runs must not let a hairline of light through.
        stroke={colors["tavern-night"]}
        strokeWidth={1}
      />
      <Path
        d={gridPath(map.columns, map.rows)}
        stroke={colors["map-line"]}
        strokeOpacity={0.6}
        strokeWidth={2}
      />
      {templates.map((area, index) => (
        <AreaMark key={area.id} area={area} map={map} color={AREA_COLORS[index % 5]!} />
      ))}
      {reachable ? (
        <Path
          d={cellsPath(reachable.keys())}
          fill={colors["gold-300"]}
          fillOpacity={0.45}
          stroke={colors["gold-700"]}
          strokeWidth={5}
          strokeDasharray={[14, 9]}
        />
      ) : null}
      {map.walls.map((wall) => (
        <WallMark key={`${wall.orientation}-${wall.column}-${wall.row}`} wall={wall} />
      ))}
      {tokens.map((token) => (
        <TokenMark
          key={token.id}
          token={token}
          shift={tokensUnder(token, tokens) * SHARED_CELL_SHIFT}
          isActing={token.id === combat?.currentTokenId}
          isSelected={token.id === selectedId}
        />
      ))}
    </>
  );
});

/** Areas take these colors in turn. */
const AREA_COLORS = [
  colors["area-1"],
  colors["area-2"],
  colors["area-3"],
  colors["area-4"],
  colors["area-5"],
];

/** Tokens in the same cell are drawn a little apart, so that each one shows. */
const SHARED_CELL_SHIFT = 14;

function tokensUnder(token: PlayerToken, tokens: readonly PlayerToken[]): number {
  const isSameCell = ({ position }: PlayerToken) =>
    position.column === token.position.column && position.row === token.position.row;
  return tokens.slice(0, tokens.indexOf(token)).filter(isSameCell).length;
}

function AreaMark({
  area,
  map,
  color,
}: {
  area: PlayerTableView["templates"][number];
  map: PlayerTableView["map"];
  color: string;
}) {
  const cells = cellsOf(area, map)
    .map(({ column, row }) => `M${column * UNIT + 4} ${row * UNIT + 4}h92v92h-92z`)
    .join("");
  return (
    <>
      <Path d={cells} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={4} />
      <Circle
        cx={(area.origin.column + 0.5) * UNIT}
        cy={(area.origin.row + 0.5) * UNIT}
        r={12}
        fill={color}
        stroke={colors.ink}
        strokeWidth={3}
      />
    </>
  );
}

/**
 * A wall is dark with a light outline, visible on light cells and on fog (A11Y-12). A door is
 * shorter and thicker: filled when closed, hollow and dashed when open (A11Y-13).
 */
function WallMark({ wall }: { wall: Wall }) {
  const length = wall.door ? 60 : UNIT;
  const thickness = wall.door ? 22 : 12;
  const isVertical = wall.orientation === "vertical";
  const along = (UNIT - length) / 2;
  const across = -thickness / 2;
  return (
    <Rect
      x={wall.column * UNIT + (isVertical ? across : along)}
      y={wall.row * UNIT + (isVertical ? along : across)}
      width={isVertical ? thickness : length}
      height={isVertical ? length : thickness}
      {...wallStyle(wall)}
    />
  );
}

function wallStyle({ door }: Wall) {
  if (!door) return { fill: colors.ink, stroke: colors["gold-400"], strokeWidth: 3 };
  if (!door.isOpen) return { fill: colors["gold-500"], stroke: colors.ink, strokeWidth: 5 };
  return {
    fill: colors["parchment-50"],
    fillOpacity: 0.7,
    stroke: colors.ink,
    strokeWidth: 5,
    strokeDasharray: [10, 7],
  };
}

/** A shape and a color per kind: the shape alone tells them apart (A11Y-13). */
const TOKEN_STYLES = {
  character: { fill: colors["token-character"], edge: colors["token-character-edge"], corner: 40 },
  creature: { fill: colors["token-creature"], edge: colors["token-creature-edge"], corner: 0 },
  object: { fill: colors["token-object"], edge: colors["token-object-edge"], corner: 12 },
};

function TokenMark({
  token,
  shift,
  isActing,
  isSelected,
}: {
  token: PlayerToken;
  shift: number;
  isActing: boolean;
  isSelected: boolean;
}) {
  const { fill, edge, corner } = TOKEN_STYLES[token.kind];
  const vitality = vitalityOf(token.health);
  const isDown = vitality === 0;
  return (
    <G x={token.position.column * UNIT + shift} y={token.position.row * UNIT + shift}>
      {isActing ? (
        <>
          <Rect {...RING} rx={corner + 8} stroke={colors.ink} strokeWidth={14} />
          <Rect {...RING} rx={corner + 8} stroke={colors["gold-400"]} strokeWidth={8} />
        </>
      ) : null}
      {isSelected ? (
        <Rect {...RING} rx={corner + 8} stroke={colors["ember-400"]} strokeWidth={10} />
      ) : null}
      <Rect
        x={10}
        y={10}
        width={80}
        height={80}
        rx={corner}
        fill={isDown ? colors["parchment-400"] : fill}
        stroke={edge}
        strokeWidth={5}
        {...(token.kind === "object" ? { strokeDasharray: [12, 8] } : {})}
      />
      <Text
        x={50}
        y={62}
        textAnchor="middle"
        fontFamily={fonts.bodyStrong}
        fontSize={34}
        fill={colors.ink}
      >
        {tokenInitials(token.name)}
      </Text>
      {isDown ? (
        <>
          <Line {...CROSS} x1={22} x2={78} />
          <Line {...CROSS} x1={78} x2={22} />
        </>
      ) : null}
      {vitality !== null && vitality > 0 ? <HealthBar share={vitality} /> : null}
      {token.conditions.length > 0 ? (
        <>
          <Circle
            cx={86}
            cy={14}
            r={15}
            fill={colors["gold-300"]}
            stroke={colors.ink}
            strokeWidth={3}
          />
          <Text
            x={86}
            y={21}
            textAnchor="middle"
            fontFamily={fonts.bodyStrong}
            fontSize={20}
            fill={colors.ink}
          >
            {token.conditions.length}
          </Text>
        </>
      ) : null}
      {token.isMine ? (
        <Path d={STAR} fill={colors["gold-500"]} stroke={colors.ink} strokeWidth={3} />
      ) : null}
    </G>
  );
}

const RING = { x: 3, y: 3, width: 94, height: 94, fill: "none" };
const CROSS = { y1: 22, y2: 78, stroke: colors["danger-600"], strokeWidth: 12 };
/** A five-pointed star on the top left corner. */
const STAR = "M14 -4L19 8L32 9L22 18L25 31L14 24L3 31L6 18L-4 9L9 8Z";

function HealthBar({ share }: { share: number }) {
  const name = share > 0.5 ? "health-high" : share > 0.25 ? "health-mid" : "health-low";
  return (
    <>
      <Rect
        x={10}
        y={86}
        width={80}
        height={12}
        fill={colors["parchment-50"]}
        stroke={colors.ink}
        strokeWidth={3}
      />
      <Rect x={12} y={88} width={76 * Math.min(1, share)} height={8} fill={colors[name]} />
    </>
  );
}
