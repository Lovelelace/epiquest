import type { DieKind, PaletteDie } from "@epiquest/rules";
import Svg, { Polygon } from "react-native-svg";
import { colors } from "../../../shared/theme";

/** Outline of each die, seen from the front, in a 100-unit square: the same as on the web. */
const OUTLINES: Record<PaletteDie, string> = {
  4: "50,8 94,88 6,88",
  6: "14,14 86,14 86,86 14,86",
  8: "50,4 94,50 50,96 6,50",
  10: "50,4 92,42 50,96 8,42",
  12: "50,5 95,38 78,92 22,92 5,38",
  20: "50,4 92,27 92,73 50,96 8,73 8,27",
  100: "50,4 92,42 50,96 8,42",
};

/** The outline of a die. Decorative: its name or its value is always written beside it. */
export function DieShape({
  kind,
  size,
}: {
  kind: DieKind | PaletteDie;
  size: number;
}): React.JSX.Element {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Polygon
        points={OUTLINES[kind === "pct" ? 100 : kind]}
        fill={colors["parchment-100"]}
        stroke={colors["gold-700"]}
        strokeWidth={5}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
