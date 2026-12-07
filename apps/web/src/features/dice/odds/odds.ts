import { diceProbabilities, parseDiceExpression, type DiceProbabilities } from "@epiquest/rules";

/** Réponse du calcul : les probabilités, ou `null` si l'expression ne se calcule pas. */
export type OddsResult = DiceProbabilities | null;

/** Probabilités d'une expression de la palette. `null` si elle est vide ou invalide. */
export function computeOdds(expression: string): OddsResult {
  if (expression.trim() === "") return null;
  try {
    return diceProbabilities(parseDiceExpression(expression));
  } catch {
    return null;
  }
}

/** Au-delà de ce nombre de totaux possibles, des barres seraient trop fines : on trace une courbe. */
export const MAX_BARS = 40;

export function oddsShape(odds: DiceProbabilities): "bars" | "curve" {
  return odds.distribution.length <= MAX_BARS ? "bars" : "curve";
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Courbe lissée qui passe par chaque point sans dépasser (interpolation cubique monotone de
 * Fritsch et Carlson) : entre deux totaux, la courbe ne monte jamais au-dessus du plus haut des
 * deux ni ne descend sous le plus bas. Une courbe lissée ordinaire ferait des bosses, et pourrait
 * même passer sous zéro.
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

const percent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 });
const smallPercent = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumSignificantDigits: 2,
});

/**
 * Pourcentage lisible : `8,3 %`, `0,042 %` pour les très petites chances, `< 0,001 %` en deçà,
 * `> 99,9 %` pour un presque certain.
 */
export function formatChance(probability: number): string {
  if (probability <= 0) return "0 %";
  if (probability >= 1) return "100 %";
  // Presque certain sans l'être : « 100 % » mentirait.
  if (probability > 0.999) return "> 99,9 %";
  if (probability < 0.00001) return "< 0,001 %";
  return probability < 0.001 ? smallPercent.format(probability) : percent.format(probability);
}
