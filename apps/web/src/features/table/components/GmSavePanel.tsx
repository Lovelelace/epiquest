"use client";

import { ABILITIES, type Ability } from "@epiquest/rules";
import {
  TABLE_EVENTS,
  type SaveOutcome,
  type TableRollVisibility,
  type TableState,
} from "@epiquest/schemas";
import { useId, useState, type FormEvent } from "react";
import { tokensInArea } from "../areas";
import { rollNote } from "./GmAttackPanel";
import type { SendAction } from "./GmControls";
import { buttonClasses, controlClasses } from "@/shared/components";

const FIELD = controlClasses;

export const ABILITY_LABELS: Record<Ability, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

/** One line per token: "Goblin Scout: 5, failure, 9 fire damage (0 / 7 HP)." */
export function describeSaveResults(
  state: TableState,
  outcome: SaveOutcome,
  type: string,
): string[] {
  const suffix = type === "" ? "" : ` ${type}`;
  return outcome.results.map((result) => {
    const token = state.tokens.find((item) => item.id === result.tokenId);
    const name = token?.name ?? "A token";
    const verdict = result.isAutomaticFailure
      ? `fails automatically (${result.reasons[0]?.replace("fails: ", "") ?? "condition"})`
      : `${result.total}${rollNote(result)}, ${result.isSuccess ? "success" : "failure"}`;
    const bonus =
      result.isBonusKnown || result.isAutomaticFailure ? "" : " (bonus unknown, counted as +0)";
    if (result.damage === null) return `${name}: ${verdict}${bonus}.`;
    const left =
      result.damageApplied !== null && token?.hitPoints != null
        ? ` (${Math.max(0, token.hitPoints.current - result.damageApplied)} / ${token.hitPoints.maximum} HP)`
        : result.damageApplied === null
          ? ", not applied"
          : "";
    return `${name}: ${verdict}${bonus}, ${result.damage}${suffix} damage${left}.`;
  });
}

/**
 * Group saving throw: the GM picks who saves (by hand or from an area of effect), the ability and
 * the DC, and optionally the damage. The server rolls every save and the damage once for all.
 */
export function GmSavePanel({ state, send }: { state: TableState; send: SendAction }) {
  const ids = useId();
  const candidates = state.tokens.filter((token) => token.hitPoints !== null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [label, setLabel] = useState("Fireball");
  const [ability, setAbility] = useState<Ability>("dex");
  const [dc, setDc] = useState(15);
  const [damage, setDamage] = useState("8d6");
  const [damageType, setDamageType] = useState("fire");
  const [onSuccess, setOnSuccess] = useState<"half" | "none">("half");
  const [applyDamage, setApplyDamage] = useState(true);
  const [visibility, setVisibility] = useState<TableRollVisibility>("public");
  const [summary, setSummary] = useState("");
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  function takeFromArea(templateId: string): void {
    const area = state.templates.find((template) => template.id === templateId);
    if (area === undefined) return;
    const inside = tokensInArea(area, state.map, candidates);
    setSelected(new Set(inside.map((token) => token.id)));
    setLabel(area.label);
    setSummary(
      inside.length === 0
        ? `Nobody stands in ${area.label}.`
        : `${inside.length} ${inside.length === 1 ? "token" : "tokens"} in ${area.label}.`,
    );
  }

  function toggle(tokenId: string, isChecked: boolean): void {
    const next = new Set(selected);
    if (isChecked) next.add(tokenId);
    else next.delete(tokenId);
    setSelected(next);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const tokenIds = candidates.filter((token) => selected.has(token.id)).map((token) => token.id);
    if (tokenIds.length === 0) {
      setSummary("Choose who makes the saving throw.");
      return;
    }
    setBusy(true);
    const before = state;
    const ack = await send(TABLE_EVENTS.save, {
      campaignId: state.campaignId,
      label: label.trim() === "" ? "Saving throw" : label.trim(),
      tokenIds,
      ability,
      dc,
      damage: damage.trim() === "" ? null : damage.trim(),
      damageType: damageType.trim(),
      onSuccess,
      applyDamage,
      visibility,
    });
    setBusy(false);
    if (!ack.ok) {
      setSummary(`Refused: ${ack.error.message}`);
      setLines([]);
      return;
    }
    if (ack.save === undefined) return;
    const successes = ack.save.results.filter((result) => result.isSuccess).length;
    const failures = ack.save.results.length - successes;
    const rolled =
      ack.save.damageRoll === null ? "" : `, ${ack.save.damageRoll.total} damage rolled`;
    setSummary(
      `${label}: ${successes} ${successes === 1 ? "success" : "successes"}, ${failures} ${
        failures === 1 ? "failure" : "failures"
      }${rolled}.`,
    );
    setLines(describeSaveResults(before, ack.save, damageType.trim()));
  }

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="space-y-3 rounded border-2 border-tavern-700 p-3"
    >
      <h2 id={`${ids}-title`} className="font-display text-lg font-bold text-parchment-50">
        Saving throw
      </h2>
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
        {state.templates.length === 0 ? null : (
          <label className="flex flex-col gap-1">
            Take the targets from an area
            <select
              className={FIELD}
              value=""
              onChange={(event) => takeFromArea(event.target.value)}
            >
              <option value="">Choose an area</option>
              {state.templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <fieldset>
          <legend className="mb-1 font-medium">Who saves</legend>
          <div className="grid grid-cols-2 gap-1">
            {candidates.map((token) => (
              <label key={token.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-gold-400"
                  checked={selected.has(token.id)}
                  onChange={(event) => toggle(token.id, event.target.checked)}
                />
                {token.name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            Name
            <input
              className={`${FIELD} w-36`}
              value={label}
              maxLength={80}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1">
            Ability
            <select
              className={FIELD}
              value={ability}
              onChange={(event) => setAbility(event.target.value as Ability)}
            >
              {ABILITIES.map((item) => (
                <option key={item} value={item}>
                  {ABILITY_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <abbr title="Difficulty Class">DC</abbr>
            <input
              type="number"
              min={1}
              max={40}
              className={`${FIELD} w-20`}
              value={dc}
              onChange={(event) =>
                setDc(Math.min(40, Math.max(1, Math.round(Number(event.target.value) || 1))))
              }
            />
          </label>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            Damage on a failure
            <input
              className={`${FIELD} w-28 font-mono`}
              value={damage}
              placeholder="none"
              onChange={(event) => setDamage(event.target.value)}
              aria-describedby={`${ids}-damage`}
            />
          </label>
          <label className="flex flex-col gap-1">
            Damage type
            <input
              className={`${FIELD} w-28`}
              value={damageType}
              maxLength={40}
              onChange={(event) => setDamageType(event.target.value)}
            />
          </label>
        </div>
        <p id={`${ids}-damage`} className="text-sm text-parchment-300">
          Dice such as 8d6, rolled once for everyone. Empty for a save without damage.
        </p>
        <fieldset className="flex flex-wrap gap-3">
          <legend className="mb-1 font-medium">On a success</legend>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name={`${ids}-success`}
              className="h-5 w-5 accent-gold-400"
              checked={onSuccess === "half"}
              onChange={() => setOnSuccess("half")}
            />
            Half damage
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name={`${ids}-success`}
              className="h-5 w-5 accent-gold-400"
              checked={onSuccess === "none"}
              onChange={() => setOnSuccess("none")}
            />
            No damage
          </label>
        </fieldset>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-5 w-5 accent-gold-400"
            checked={applyDamage}
            onChange={(event) => setApplyDamage(event.target.checked)}
          />
          Apply the damage
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-5 w-5 accent-gold-400"
            checked={visibility === "gm"}
            onChange={(event) => setVisibility(event.target.checked ? "gm" : "public")}
          />
          Secret rolls (GM only)
        </label>
        <button type="submit" disabled={busy} className={buttonClasses("primary", "sm")}>
          {busy ? "Rolling…" : "Roll the saving throws"}
        </button>
      </form>
      <div role="status" className="space-y-1">
        <p className="min-h-5 font-medium">{summary}</p>
        {lines.length === 0 ? null : (
          <ul className="list-disc space-y-0.5 pl-5 text-sm">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
