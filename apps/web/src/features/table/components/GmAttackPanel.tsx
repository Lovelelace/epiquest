"use client";

import {
  TABLE_EVENTS,
  type AttackMode,
  type AttackOutcome,
  type TableRollVisibility,
  type TableState,
  type TableToken,
} from "@epiquest/schemas";
import { useId, useState } from "react";
import type { SendAction } from "./GmControls";
import { buttonClasses, controlClasses } from "@/shared/components";

const FIELD = controlClasses;
const PRIMARY = buttonClasses("primary", "sm");

const MODES: { value: AttackMode; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "advantage", label: "Advantage" },
  { value: "disadvantage", label: "Disadvantage" },
];

/** "+5 to hit, 1d6 + 3 piercing". */
function describeAttack(attack: TableToken["attacks"][number]): string {
  const bonus = attack.attackBonus >= 0 ? `+${attack.attackBonus}` : String(attack.attackBonus);
  const type = attack.damageType === "" ? "" : ` ${attack.damageType}`;
  return `${bonus} to hit, ${attack.damage}${type}`;
}

/** What happened, in one sentence for the GM. */
/** ", with advantage: target prone, within 5 ft", or nothing for a plain roll. */
export function rollNote({ mode, reasons }: { mode: string; reasons: readonly string[] }): string {
  if (mode === "normal") {
    return reasons.length === 0 ? "" : `, advantage and disadvantage cancel out`;
  }
  const why = reasons
    .filter((reason) => reason.startsWith(mode))
    .map((reason) => reason.slice(mode.length + 2));
  return `, with ${mode}${why.length === 0 ? "" : `: ${why.join(", ")}`}`;
}

export function describeOutcome(
  attacker: TableToken,
  target: TableToken,
  outcome: AttackOutcome,
): string {
  const total = outcome.attackRoll.total;
  const against =
    outcome.targetArmorClass === null ? "" : ` against Armor Class ${outcome.targetArmorClass}`;
  if (outcome.isHit === false)
    return `${attacker.name} misses ${target.name} (${total}${against}${rollNote(outcome)}).`;
  const damage = outcome.damageRoll?.total ?? 0;
  const head = outcome.isCritical
    ? `Critical hit! ${attacker.name} hits ${target.name}`
    : outcome.isHit === true
      ? `${attacker.name} hits ${target.name}`
      : `${attacker.name} rolls ${total} against ${target.name}, whose Armor Class is unknown`;
  const roll = outcome.isHit === null ? "" : ` (${total}${against}${rollNote(outcome)})`;
  if (outcome.damageApplied !== null && target.hitPoints !== null) {
    const left = Math.max(0, target.hitPoints.current - outcome.damageApplied);
    const state = left === 0 ? (target.kind === "character" ? ", down" : ", defeated") : "";
    return `${head}${roll}: ${damage} damage, ${target.name} now has ${left} / ${target.hitPoints.maximum} HP${state}.`;
  }
  return `${head}${roll}: ${damage} damage${outcome.isHit === null ? " if it hits" : ""}, not applied.`;
}

/**
 * Targeted attack, like a virtual tabletop's attack card: the GM picks who attacks, with what and
 * whom. The server rolls the attack against the target's Armor Class and the damage, then applies
 * it to the target if asked. The attacker defaults to the combatant whose turn it is.
 */
export function GmAttackPanel({ state, send }: { state: TableState; send: SendAction }) {
  const ids = useId();
  const attackers = state.tokens.filter((token) => token.attacks.length > 0);
  const acting = attackers.find((token) => token.id === state.combat?.currentTokenId);
  const [chosenAttacker, setChosenAttacker] = useState<string | null>(null);
  const attacker =
    attackers.find((token) => token.id === chosenAttacker) ?? acting ?? attackers[0] ?? null;
  const targets = state.tokens.filter(
    (token) => token.id !== attacker?.id && token.hitPoints !== null,
  );
  const [attackIndex, setAttackIndex] = useState(0);
  const [chosenTarget, setChosenTarget] = useState<string | null>(null);
  const target = targets.find((token) => token.id === chosenTarget) ?? targets[0] ?? null;
  const [mode, setMode] = useState<AttackMode>("normal");
  const [applyDamage, setApplyDamage] = useState(true);
  const [visibility, setVisibility] = useState<TableRollVisibility>("public");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  if (attacker === null) {
    return (
      <section aria-labelledby={`${ids}-title`} className="space-y-2">
        <h2 id={`${ids}-title`} className="font-display text-lg font-bold text-parchment-50">
          Attack
        </h2>
        <p>
          No token has attacks yet. Monsters from the Bestiary tab and characters added from their
          sheet come with theirs.
        </p>
      </section>
    );
  }
  const attack = attacker.attacks[attackIndex] ?? attacker.attacks[0]!;
  const isHidden = !attacker.isVisibleToPlayers || target?.isVisibleToPlayers === false;

  async function roll(): Promise<void> {
    if (attacker === null || target === null) return;
    setBusy(true);
    const ack = await send(TABLE_EVENTS.attack, {
      campaignId: state.campaignId,
      attackerId: attacker.id,
      attackIndex: Math.min(attackIndex, attacker.attacks.length - 1),
      targetId: target.id,
      mode,
      visibility,
      applyDamage,
    });
    setBusy(false);
    if (!ack.ok) setFeedback(`Refused: ${ack.error.message}`);
    else if (ack.attack !== undefined) setFeedback(describeOutcome(attacker, target, ack.attack));
  }

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="space-y-3 rounded border-2 border-tavern-700 p-3"
    >
      <h2 id={`${ids}-title`} className="font-display text-lg font-bold text-parchment-50">
        Attack
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          Attacker
          <select
            className={FIELD}
            value={attacker.id}
            onChange={(event) => {
              setChosenAttacker(event.target.value);
              setAttackIndex(0);
            }}
          >
            {attackers.map((token) => (
              <option key={token.id} value={token.id}>
                {token.name}
                {token.id === acting?.id ? " (their turn)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          With
          <select
            className={FIELD}
            value={Math.min(attackIndex, attacker.attacks.length - 1)}
            onChange={(event) => setAttackIndex(Number(event.target.value))}
          >
            {attacker.attacks.map((item, index) => (
              <option key={`${item.name}-${index}`} value={index}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Target
          <select
            className={FIELD}
            value={target?.id ?? ""}
            onChange={(event) => setChosenTarget(event.target.value)}
          >
            {targets.map((token) => (
              <option key={token.id} value={token.id}>
                {token.name} (AC {token.armorClass ?? "?"}, {token.hitPoints?.current} HP)
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-sm text-parchment-300">
        {attack.name}: {describeAttack(attack)}.
      </p>
      <fieldset className="flex flex-wrap gap-3">
        <legend className="sr-only">Roll</legend>
        {MODES.map((item) => (
          <label key={item.value} className="flex items-center gap-1">
            <input
              type="radio"
              name={`${ids}-mode`}
              className="h-5 w-5 accent-gold-400"
              checked={mode === item.value}
              onChange={() => setMode(item.value)}
            />
            {item.label}
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="h-5 w-5 accent-gold-400"
          checked={applyDamage}
          onChange={(event) => setApplyDamage(event.target.checked)}
        />
        Apply the damage on a hit
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="h-5 w-5 accent-gold-400"
          checked={visibility === "gm" || isHidden}
          disabled={isHidden}
          aria-describedby={isHidden ? `${ids}-secret` : undefined}
          onChange={(event) => setVisibility(event.target.checked ? "gm" : "public")}
        />
        Secret roll (GM only)
      </label>
      {isHidden ? (
        <p id={`${ids}-secret`} className="text-sm text-parchment-300">
          A hidden token takes part: the rolls stay secret.
        </p>
      ) : null}
      <button
        type="button"
        className={PRIMARY}
        disabled={busy || target === null}
        onClick={() => void roll()}
      >
        {busy ? "Rolling…" : "Roll the attack"}
      </button>
      <p role="status" className="min-h-6 font-medium">
        {feedback}
      </p>
    </section>
  );
}
