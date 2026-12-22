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
