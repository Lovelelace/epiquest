"use client";

import { probabilityAtLeast, type DiceProbabilities } from "@epiquest/rules";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { formatChance, monotonePath, oddsShape } from "../odds/odds";
import { controlClasses } from "@/shared/components";
import { OddsCalculator } from "../odds/run-odds";

/** Chart dimensions (`viewBox` units); it stretches to the column width. */
const WIDTH = 280;
const HEIGHT = 130;
const MARGIN = { top: 10, right: 6, bottom: 20, left: 34 };
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = HEIGHT - MARGIN.top - MARGIN.bottom;
const BASELINE = MARGIN.top + PLOT_H;

/** Mark colors: the accent for what reaches the target value, a muted brown for the rest. */
const ACCENT = "var(--color-gold-400)";
const MUTED = "var(--color-chart-muted)";

export interface DiceOddsProps {
  /** Expression of the roll built in the palette (`2d20kh1 + 5`). Empty: nothing to compute. */
  expression: string;
}

/**
 * Odds of the built roll: every possible total, and the chance to reach a value (a target's AC, a
 * saving throw's DC). Bars for small rolls, a smooth curve beyond 40 totals. Computed in a Web
 * Worker. A table of values backs up the chart.
 */
export function DiceOdds({ expression }: DiceOddsProps) {
  const id = useId().replace(/:/g, "");
  const calculator = useRef<OddsCalculator | null>(null);
  const [odds, setOdds] = useState<DiceProbabilities | null>(null);
  const [computing, setComputing] = useState(false);
  const [target, setTarget] = useState("");
  const [hover, setHover] = useState<number | null>(null);
  const [tableOpen, setTableOpen] = useState(false);

  useEffect(() => {
    calculator.current = new OddsCalculator();
    return () => calculator.current?.dispose();
  }, []);

  useEffect(() => {
    let current = true;
    if (expression === "") {
      setOdds(null);
      return;
    }
    setComputing(true);
    const run = (calculator.current ??= new OddsCalculator());
    void run.compute(expression).then((result) => {
      if (!current) return;
      setOdds(result);
      setComputing(false);
      setHover(null);
    });
    return () => {
      current = false;
    };
  }, [expression]);

  const goal = target.trim() === "" ? null : Number(target);
  const validGoal = goal !== null && Number.isInteger(goal) ? goal : null;

  // Probability of reaching at least each total, from largest to smallest.
  const atLeast = useMemo(() => {
    const result = new Map<number, number>();
    if (!odds) return result;
    let sum = 0;
    for (let i = odds.distribution.length - 1; i >= 0; i -= 1) {
      const { value, probability } = odds.distribution[i]!;
      sum += probability;
      result.set(value, Math.min(1, sum));
    }
    return result;
  }, [odds]);

  const chance = odds && validGoal !== null ? probabilityAtLeast(odds, validGoal) : null;

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-3 rounded-xl border border-tavern-600 bg-linear-to-b from-tavern-750 to-tavern-850 p-5 text-parchment-100"
    >
      <h2 id={`${id}-title`} className="font-display text-xl font-bold text-parchment-50">
        Odds
      </h2>

      {expression === "" ? (
        <p className="text-sm text-parchment-300">Choose dice to see their odds.</p>
      ) : !odds ? (
        <p className="text-sm text-parchment-300">
          {computing ? "Computing…" : "Cannot compute the odds."}
        </p>
      ) : (
        <>
          <Chart
            id={id}
            odds={odds}
            goal={validGoal}
            hover={hover}
            onHover={setHover}
            atLeast={atLeast}
          />

          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label htmlFor={`${id}-target`} className="block text-sm font-medium">
                Reach at least
              </label>
              <input
                id={`${id}-target`}
                type="number"
                inputMode="numeric"
                step={1}
                value={target}
                placeholder="AC, DC…"
                onChange={(event) => setTarget(event.target.value)}
                className={`mt-1 min-h-11 w-full ${controlClasses}`}
              />
            </div>
            <p aria-live="polite" className="min-w-24 pb-2 text-right">
              {chance === null ? null : (
                <>
                  <span className="sr-only">Chance to reach {validGoal}: </span>
                  <span className="font-display text-2xl font-bold text-gold-300">
                    {formatChance(chance)}
                  </span>
                </>
              )}
            </p>
          </div>

          {odds.exact ? null : (
            <p className="text-sm text-parchment-300">
              Roll too large for an exact calculation: estimated by simulation.
            </p>
          )}

          <details onToggle={(event) => setTableOpen(event.currentTarget.open)}>
            <summary className="cursor-pointer text-sm text-gold-300 underline-offset-4 hover:underline">
              Table of values
            </summary>
            {tableOpen ? (
              <div
                role="region"
                aria-label="Table of values, scrolls"
                tabIndex={0}
                className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-tavern-600 bg-tavern-900 text-parchment-100"
              >
                <table className="w-full text-sm">
                  <caption className="sr-only">Odds of each total of {expression}</caption>
                  <thead className="sticky top-0 bg-tavern-750">
                    <tr>
                      <th scope="col" className="px-2 py-1 text-left">
                        Total
                      </th>
                      <th scope="col" className="px-2 py-1 text-right">
                        Probability
                      </th>
                      <th scope="col" className="px-2 py-1 text-right">
                        At least this total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {odds.distribution.map(({ value, probability }) => (
                      <tr key={value} className="border-t border-tavern-700">
                        <th scope="row" className="px-2 py-1 text-left font-mono font-normal">
                          {value}
                        </th>
                        <td className="px-2 py-1 text-right">{formatChance(probability)}</td>
                        <td className="px-2 py-1 text-right">
                          {formatChance(atLeast.get(value) ?? 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </details>
        </>
      )}
    </section>
  );
}

interface ChartProps {
  id: string;
  odds: DiceProbabilities;
  goal: number | null;
  hover: number | null;
  onHover: (value: number | null) => void;
  atLeast: Map<number, number>;
}

/** Bar with rounded top corners (4px), square on the baseline. */
function barPath(x: number, width: number, top: number): string {
  const r = Math.min(4, width / 2, BASELINE - top);
  return `M${x},${BASELINE}V${top + r}Q${x},${top} ${x + r},${top}H${x + width - r}Q${x + width},${top} ${x + width},${top + r}V${BASELINE}Z`;
}

function Chart({ id, odds, goal, hover, onHover, atLeast }: ChartProps) {
  const { distribution, min, max } = odds;
  const peak = Math.max(...distribution.map((entry) => entry.probability), 0) || 1;
  const y = (p: number) => BASELINE - (p / peak) * PLOT_H;
  const shape = oddsShape(odds);
  const reached = (value: number) => goal === null || value >= goal;
  const hovered = hover === null ? null : distribution.find((entry) => entry.value === hover);

  let marks: ReactNode;
  let goalX: number | null = null;
  let hoverX: number | null = null;

  if (shape === "bars") {
    const slot = PLOT_W / distribution.length;
    const width = Math.max(1, Math.min(24, slot - 2));
    const slotX = (i: number) => MARGIN.left + i * slot;
    const goalIndex = goal === null ? -1 : distribution.findIndex((entry) => entry.value >= goal);
    if (goal !== null && goal > min && goalIndex > 0) goalX = slotX(goalIndex);
    const hoverIndex = distribution.findIndex((entry) => entry.value === hover);
    if (hoverIndex >= 0) hoverX = slotX(hoverIndex) + slot / 2;
    marks = distribution.map(({ value, probability }, i) => (
      <g key={value}>
        <path
          d={barPath(slotX(i) + (slot - width) / 2, width, y(probability))}
          fill={reached(value) ? ACCENT : MUTED}
          opacity={hover === null || hover === value ? 1 : 0.55}
        />
        {/* Hover area wider than the bar: the full height of its column. */}
        <rect
          x={slotX(i)}
          y={MARGIN.top}
          width={slot}
          height={PLOT_H}
          fill="transparent"
          onPointerEnter={() => onHover(value)}
        />
      </g>
    ));
  } else {
    const x = (value: number) => MARGIN.left + ((value - min) / (max - min || 1)) * PLOT_W;
    const line = monotonePath(
      distribution.map(({ value, probability }) => ({ x: x(value), y: y(probability) })),
    );
    const area = `${line}L${x(max)},${BASELINE}L${x(min)},${BASELINE}Z`;
    if (goal !== null && goal > min && goal <= max) goalX = x(goal - 0.5);
    if (hovered) hoverX = x(hovered.value);
    const clip = `${id}-reached`;
    marks = (
      <>
        <clipPath id={clip}>
          <rect x={goalX ?? 0} y={0} width={WIDTH} height={HEIGHT} />
        </clipPath>
        <path
          d={area}
          fill={goal === null ? ACCENT : MUTED}
          opacity={goal === null ? 0.18 : 0.25}
        />
        <path
          d={line}
          fill="none"
          stroke={goal === null ? ACCENT : MUTED}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {goal !== null && goal <= max ? (
          <g clipPath={`url(#${clip})`}>
            <path d={area} fill={ACCENT} opacity={0.3} />
            <path d={line} fill="none" stroke={ACCENT} strokeWidth={2} strokeLinejoin="round" />
          </g>
        ) : null}
        {hovered ? (
          <circle
            cx={hoverX!}
            cy={y(hovered.probability)}
            r={4}
            fill={ACCENT}
            stroke="var(--color-tavern-900)"
            strokeWidth={2}
          />
        ) : null}
      </>
    );
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    if (shape === "bars") return;
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * WIDTH;
    const value = Math.round(min + ((px - MARGIN.left) / PLOT_W) * (max - min));
    const clamped = Math.min(max, Math.max(min, value));
    onHover(distribution.some((entry) => entry.value === clamped) ? clamped : null);
  }

  return (
    // A band at the top holds the tooltip, so it covers neither the heading nor the curve.
    <div className="relative pt-7">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block w-full"
        role="img"
        aria-label={`Probability of each total, from ${min} to ${max}. Details in the table of values.`}
        onPointerMove={onPointerMove}
        onPointerLeave={() => onHover(null)}
      >
        {/* Top line (highest probability) and baseline: thin and subtle. */}
        <line
          x1={MARGIN.left}
          x2={WIDTH - MARGIN.right}
          y1={MARGIN.top}
          y2={MARGIN.top}
          stroke="var(--color-tavern-600)"
          strokeWidth={1}
        />
        <text
          x={MARGIN.left - 4}
          y={MARGIN.top + 4}
          textAnchor="end"
          fontSize={10}
          fill="var(--color-parchment-300)"
        >
          {formatChance(peak)}
        </text>
        <text
          x={MARGIN.left - 4}
          y={BASELINE}
          textAnchor="end"
          fontSize={10}
          fill="var(--color-parchment-300)"
        >
          0
        </text>
        {marks}
        <line
          x1={MARGIN.left}
          x2={WIDTH - MARGIN.right}
          y1={BASELINE}
          y2={BASELINE}
          stroke="var(--color-tavern-500)"
          strokeWidth={1}
        />
        {goalX !== null ? (
          <line
            x1={goalX}
            x2={goalX}
            y1={MARGIN.top}
            y2={BASELINE}
            stroke="var(--color-parchment-200)"
            strokeWidth={1}
          />
        ) : null}
        {goalX === null || goalX - MARGIN.left > 22 ? (
          <text x={MARGIN.left} y={HEIGHT - 6} fontSize={10} fill="var(--color-parchment-300)">
            {min}
          </text>
        ) : null}
        {goalX === null || WIDTH - MARGIN.right - goalX > 22 ? (
          <text
            x={WIDTH - MARGIN.right}
            y={HEIGHT - 6}
            textAnchor="end"
            fontSize={10}
            fill="var(--color-parchment-300)"
          >
            {max}
          </text>
        ) : null}
        {goalX !== null && goal !== null ? (
          <text
            x={goalX}
            y={HEIGHT - 6}
            textAnchor="middle"
            fontSize={10}
            fill="var(--color-parchment-50)"
            fontWeight={600}
          >
            {goal}
          </text>
        ) : null}
      </svg>
      {hovered && hoverX !== null ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 max-w-full -translate-x-1/2 whitespace-nowrap rounded-md bg-parchment-50 px-2 py-1 text-xs text-ink shadow"
          style={{ left: `${Math.min(80, Math.max(20, (hoverX / WIDTH) * 100))}%` }}
        >
          <strong>{hovered.value}</strong>: {formatChance(hovered.probability)}
          <span> · at least: {formatChance(atLeast.get(hovered.value) ?? 0)}</span>
        </div>
      ) : null}
    </div>
  );
}
