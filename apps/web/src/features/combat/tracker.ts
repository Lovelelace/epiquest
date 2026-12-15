import { z } from "zod";

/** The SRD conditions, in alphabetical order. */
export const CONDITIONS = [
  "blinded",
  "charmed",
  "deafened",
  "exhaustion",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
] as const;

const combatantSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(80),
  kind: z.enum(["character", "monster"]),
  /** SRD slug, for monsters: opens the stat block. */
  monster: z.string().nullable(),
  initiative: z.number().int().nullable(),
  initiativeBonus: z.number().int(),
  /** How the initiative was rolled ("1d20 [12] + 2 = 14"), or null when typed in. */
  initiativeDetail: z.string().nullable(),
  armorClass: z.number().int().nullable(),
  hitPoints: z.number().int().min(0),
  maxHitPoints: z.number().int().min(1),
  tempHitPoints: z.number().int().min(0),
  conditions: z.array(z.enum(CONDITIONS)),
});

export const combatStateSchema = z.object({
  combatants: z.array(combatantSchema),
  /** 0 before the combat starts. */
  round: z.number().int().min(0),
  /** Whose turn it is, once started. */
  turnId: z.string().nullable(),
  /** What happened, newest first. */
  log: z.array(z.string()),
});

export type Combatant = z.infer<typeof combatantSchema>;
export type CombatState = z.infer<typeof combatStateSchema>;
export type Condition = (typeof CONDITIONS)[number];

export const EMPTY_COMBAT: CombatState = { combatants: [], round: 0, turnId: null, log: [] };

const LOG_SIZE = 50;

export type NewCombatant = Pick<
  Combatant,
  "name" | "kind" | "monster" | "initiativeBonus" | "armorClass" | "maxHitPoints"
>;

export type CombatAction =
  | { type: "add"; combatants: (NewCombatant & { id: string })[] }
  | { type: "remove"; id: string }
  | { type: "set-initiative"; id: string; initiative: number | null; detail: string | null }
  | { type: "damage"; id: string; amount: number }
  | { type: "heal"; id: string; amount: number }
  | { type: "set-temp"; id: string; amount: number }
  | { type: "toggle-condition"; id: string; condition: Condition }
  | { type: "start" }
  | { type: "next" }
  | { type: "previous" }
  | { type: "end" }
  | { type: "clear" }
  | { type: "load"; state: CombatState };

/** Initiative order: highest first, then the highest bonus, then the name. Unrolled last. */
export function turnOrder(combatants: readonly Combatant[]): Combatant[] {
  return [...combatants].sort((a, b) => {
    if (a.initiative === null || b.initiative === null) {
      if (a.initiative === b.initiative) return a.name.localeCompare(b.name);
      return a.initiative === null ? 1 : -1;
    }
    return (
      b.initiative - a.initiative ||
      b.initiativeBonus - a.initiativeBonus ||
      a.name.localeCompare(b.name)
    );
  });
}

/** A defeated monster no longer takes turns; a character at 0 HP still does (death saves). */
export function isDefeated(combatant: Combatant): boolean {
  return combatant.kind === "monster" && combatant.hitPoints === 0;
}

/** Names for `count` copies of a monster, numbered after those already in the fight. */
export function numberedNames(
  name: string,
  count: number,
  existing: readonly Combatant[],
): string[] {
  const pattern = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} (\\d+)$`);
  const used = existing
    .map((combatant) => pattern.exec(combatant.name)?.[1])
    .filter((value): value is string => value !== undefined)
    .map(Number);
  const start = used.length > 0 ? Math.max(...used) : 0;
  return Array.from({ length: count }, (_, index) => `${name} ${start + index + 1}`);
}

function withLog(state: CombatState, entry: string): CombatState {
  const prefix = state.round > 0 ? `Round ${state.round}: ` : "";
  return { ...state, log: [`${prefix}${entry}`, ...state.log].slice(0, LOG_SIZE) };
}

function update(
  state: CombatState,
  id: string,
  change: (combatant: Combatant) => Combatant,
): [CombatState, Combatant | null] {
  let changed: Combatant | null = null;
  const combatants = state.combatants.map((combatant) => {
    if (combatant.id !== id) return combatant;
    changed = change(combatant);
    return changed;
  });
  return [{ ...state, combatants }, changed];
}

function hpText(combatant: Combatant): string {
  const temp = combatant.tempHitPoints > 0 ? ` + ${combatant.tempHitPoints} temporary` : "";
  return `${combatant.hitPoints}/${combatant.maxHitPoints} HP${temp}`;
}

/** The next combatant who acts after `fromId`, skipping defeated monsters. */
function step(state: CombatState, direction: 1 | -1): CombatState {
  const order = turnOrder(state.combatants);
  const active = order.filter((combatant) => !isDefeated(combatant));
  if (active.length === 0) return state;
  const fullIndex = order.findIndex((combatant) => combatant.id === state.turnId);
  let round = state.round;
  let index = fullIndex;
  for (let tries = 0; tries < order.length; tries += 1) {
    index += direction;
    if (index >= order.length) {
      index = 0;
      round += 1;
    } else if (index < 0) {
      if (round <= 1) return state; // nothing before the first turn
      index = order.length - 1;
      round -= 1;
    }
    const candidate = order[index];
    if (candidate && !isDefeated(candidate)) {
      const next = { ...state, round, turnId: candidate.id };
      return direction === 1 && round !== state.round ? withLog(next, "a new round begins") : next;
    }
  }
  return state;
}

export function combatReducer(state: CombatState, action: CombatAction): CombatState {
  switch (action.type) {
    case "add": {
      const added: Combatant[] = action.combatants.map((combatant) => ({
        ...combatant,
        initiative: null,
        initiativeDetail: null,
        hitPoints: combatant.maxHitPoints,
        tempHitPoints: 0,
        conditions: [],
      }));
      return withLog(
        { ...state, combatants: [...state.combatants, ...added] },
        `${added.map((combatant) => combatant.name).join(", ")} joined the fight`,
      );
    }
    case "remove": {
      const removed = state.combatants.find((combatant) => combatant.id === action.id);
      if (!removed) return state;
      let next: CombatState = state;
      if (state.turnId === action.id) next = step(state, 1);
      next = {
        ...next,
        combatants: next.combatants.filter((combatant) => combatant.id !== action.id),
      };
      if (next.turnId === action.id) next = { ...next, turnId: null };
      return withLog(next, `${removed.name} left the fight`);
    }
    case "set-initiative": {
      const [next, changed] = update(state, action.id, (combatant) => ({
        ...combatant,
        initiative: action.initiative,
        initiativeDetail: action.detail,
      }));
      if (!changed || action.initiative === null) return next;
      return withLog(
        next,
        `${changed.name} initiative ${action.detail ?? String(action.initiative)}`,
      );
    }
    case "damage": {
      const amount = Math.max(0, Math.trunc(action.amount));
      const [next, changed] = update(state, action.id, (combatant) => {
        const absorbed = Math.min(combatant.tempHitPoints, amount);
        return {
          ...combatant,
          tempHitPoints: combatant.tempHitPoints - absorbed,
          hitPoints: Math.max(0, combatant.hitPoints - (amount - absorbed)),
        };
      });
      if (!changed) return state;
      const down = changed.hitPoints === 0 ? (isDefeated(changed) ? ", defeated" : ", down") : "";
      return withLog(next, `${changed.name} takes ${amount} damage (${hpText(changed)}${down})`);
    }
    case "heal": {
      const amount = Math.max(0, Math.trunc(action.amount));
      const [next, changed] = update(state, action.id, (combatant) => ({
        ...combatant,
        hitPoints: Math.min(combatant.maxHitPoints, combatant.hitPoints + amount),
      }));
      if (!changed) return state;
      return withLog(next, `${changed.name} heals ${amount} (${hpText(changed)})`);
    }
    case "set-temp": {
      const amount = Math.max(0, Math.trunc(action.amount));
      const [next, changed] = update(state, action.id, (combatant) => ({
        ...combatant,
        // Temporary hit points do not stack: the higher value is kept.
        tempHitPoints: Math.max(combatant.tempHitPoints, amount),
      }));
      if (!changed) return state;
      return withLog(next, `${changed.name} has ${changed.tempHitPoints} temporary hit points`);
    }
    case "toggle-condition": {
      let added = false;
      const [next, changed] = update(state, action.id, (combatant) => {
        added = !combatant.conditions.includes(action.condition);
        return {
          ...combatant,
          conditions: added
            ? [...combatant.conditions, action.condition].sort()
            : combatant.conditions.filter((condition) => condition !== action.condition),
        };
      });
      if (!changed) return state;
      return withLog(
        next,
        `${changed.name} ${added ? "is now" : "is no longer"} ${action.condition}`,
      );
    }
    case "start": {
      const first = turnOrder(state.combatants).find((combatant) => !isDefeated(combatant));
      if (!first) return state;
      return withLog({ ...state, round: 1, turnId: first.id }, "the combat begins");
    }
    case "next":
      return state.round === 0 ? state : step(state, 1);
    case "previous":
      return state.round === 0 ? state : step(state, -1);
    case "end":
      return withLog({ ...state, round: 0, turnId: null }, "The combat ends");
    case "clear":
      return EMPTY_COMBAT;
    case "load":
      return action.state;
  }
}

/** Combatants still waiting for their initiative. */
export function missingInitiative(state: CombatState): Combatant[] {
  return state.combatants.filter((combatant) => combatant.initiative === null);
}

/** Reads a saved combat; anything unreadable gives an empty one. */
export function loadCombat(saved: string | null): CombatState {
  if (!saved) return EMPTY_COMBAT;
  try {
    const result = combatStateSchema.safeParse(JSON.parse(saved));
    return result.success ? result.data : EMPTY_COMBAT;
  } catch {
    return EMPTY_COMBAT;
  }
}
