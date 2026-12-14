import { diceProbabilities, parseDiceExpression, type DiceProbabilities } from "@epiquest/rules";

/** Result of the computation: the odds, or `null` if the expression cannot be computed. */
export type OddsResult = DiceProbabilities | null;

/** Odds of a palette expression. `null` if it is empty or invalid. */
export function computeOdds(expression: string): OddsResult {
  if (expression.trim() === "") return null;
  try {
    return diceProbabilities(parseDiceExpression(expression));
  } catch {
    return null;
  }
}

/** Beyond this many possible totals, bars would be too thin: draw a curve instead. */
export const MAX_BARS = 40;

export function oddsShape(odds: DiceProbabilities): "bars" | "curve" {
  return odds.distribution.length <= MAX_BARS ? "bars" : "curve";
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Smooth curve through every point without overshooting (Fritsch–Carlson monotone cubic
 * interpolation): between two totals, the curve never rises above the higher of the two nor dips
 * below the lower. An ordinary smoothed curve would bulge, and could even go below zero.
 */
export function monotonePath(points: Point[]): string {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M${points[0]!.x},${points[0]!.y}`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(points[i + 1]!.x - points[i]!.x);
    slope.push((points[i + 1]!.y - points[i]!.y) / dx[i]!);
  }
  const tangent: number[] = [slope[0]!];
  for (let i = 1; i < n - 1; i += 1) {
    const a = slope[i - 1]!;
    const b = slope[i]!;
    tangent.push(
      a * b <= 0
        ? 0
        : (3 * (dx[i - 1]! + dx[i]!)) /
            ((2 * dx[i]! + dx[i - 1]!) / a + (dx[i]! + 2 * dx[i - 1]!) / b),
    );
  }
  tangent.push(slope[n - 2]!);
  const round = (v: number) => Math.round(v * 100) / 100;
  let path = `M${round(points[0]!.x)},${round(points[0]!.y)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p = points[i]!;
    const q = points[i + 1]!;
    const h = dx[i]! / 3;
    path += `C${round(p.x + h)},${round(p.y + h * tangent[i]!)},${round(q.x - h)},${round(q.y - h * tangent[i + 1]!)},${round(q.x)},${round(q.y)}`;
  }
  return path;
}

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const smallPercent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumSignificantDigits: 2,
});

/**
 * Readable percentage: `8.3%`, `0.042%` for very small chances, `< 0.001%` below that,
 * `> 99.9%` for a near certainty.
 */
export function formatChance(probability: number): string {
  if (probability <= 0) return "0%";
  if (probability >= 1) return "100%";
  // Nearly but not quite certain: "100%" would be a lie.
  if (probability > 0.999) return "> 99.9%";
  if (probability < 0.00001) return "< 0.001%";
  return probability < 0.001 ? smallPercent.format(probability) : percent.format(probability);
}
