import type { RollDie } from "../dice/random.js";
import type { SpellSlots } from "./spell-slots.js";

/** Rule error on the character state, with a stable code (CODE-16). */
export class LifeRuleError extends Error {
  constructor(
    readonly code:
      | "NO_HIT_DICE_LEFT"
      | "NO_SPELL_SLOT_LEFT"
      | "NO_SPELL_SLOT_USED"
      | "INSUFFICIENT_FUNDS"
      | "ITEM_NOT_IN_INVENTORY",
    message: string,
  ) {
    super(message);
  }
}

export interface HitPoints {
  current: number;
  temporary: number;
}

/** Damage: temporary HP are lost first, HP never go below 0. */
export function applyDamage(hitPoints: HitPoints, amount: number): HitPoints {
  const absorbed = Math.min(hitPoints.temporary, amount);
  return {
    temporary: hitPoints.temporary - absorbed,
    current: Math.max(0, hitPoints.current - (amount - absorbed)),
  };
}

/** Healing: never above the maximum; temporary HP are not healed. */
export function heal(hitPoints: HitPoints, amount: number, maximum: number): HitPoints {
  return { ...hitPoints, current: Math.min(maximum, hitPoints.current + amount) };
}

/** Temporary HP do not stack: the highest value is kept. */
export function grantTemporaryHitPoints(hitPoints: HitPoints, amount: number): HitPoints {
  return { ...hitPoints, temporary: Math.max(hitPoints.temporary, amount) };
}

export interface RestState {
  hitPoints: HitPoints;
  hitDiceRemaining: number;
  spellSlotsUsed: number[];
  pactSlotsUsed: number;
}

export interface ShortRestInput {
  state: RestState;
  hitDiceToSpend: number;
  hitDie: number;
  constitutionModifier: number;
  maximum: number;
  rollDie: RollDie;
}

export interface ShortRestResult {
  state: RestState;
  /** Each hit die spent and the HP it restores (die + Con, at least 0). */
  rolls: { value: number; healed: number }[];
}

/**
 * Short rest: each hit die spent restores its result plus the Constitution modifier.
 * Pact Magic slots are recovered.
 */
export function shortRest(input: ShortRestInput): ShortRestResult {
  const { state, hitDiceToSpend, hitDie, constitutionModifier, maximum, rollDie } = input;
  if (hitDiceToSpend > state.hitDiceRemaining) {
    throw new LifeRuleError(
      "NO_HIT_DICE_LEFT",
      `${state.hitDiceRemaining} hit dice left: cannot spend ${hitDiceToSpend}.`,
    );
  }
  const rolls = Array.from({ length: hitDiceToSpend }, () => {
    const value = rollDie(hitDie);
    return { value, healed: Math.max(0, value + constitutionModifier) };
  });
  const healed = rolls.reduce((total, roll) => total + roll.healed, 0);
  return {
    rolls,
    state: {
      ...state,
      hitPoints: heal(state.hitPoints, healed, maximum),
      hitDiceRemaining: state.hitDiceRemaining - hitDiceToSpend,
      pactSlotsUsed: 0,
    },
  };
}

/**
 * Long rest: all HP, loss of temporary HP, all slots, and recovery of half the hit dice
 * (at least 1), without exceeding the level.
 */
export function longRest(state: RestState, maximum: number, level: number): RestState {
  const recovered = Math.max(1, Math.floor(level / 2));
  return {
    hitPoints: { current: maximum, temporary: 0 },
    hitDiceRemaining: Math.min(level, state.hitDiceRemaining + recovered),
    spellSlotsUsed: state.spellSlotsUsed.map(() => 0),
    pactSlotsUsed: 0,
  };
}

/** A slot by its spell level, or a slot of Pact Magic. */
export type SpellSlotKind = number | "pact";

/**
 * Spends a slot (a spell is cast), or gives one back (Arcane Recovery, or a slip). Refuses to
 * spend more slots than the character has, and to give back one that was not spent.
 */
export function changeSpellSlot<T extends Pick<RestState, "spellSlotsUsed" | "pactSlotsUsed">>(
  state: T,
  available: SpellSlots,
  slot: SpellSlotKind,
  change: "spend" | "recover",
): T {
  const total = slot === "pact" ? (available.pact?.count ?? 0) : (available.slots[slot - 1] ?? 0);
  const used = slot === "pact" ? state.pactSlotsUsed : (state.spellSlotsUsed[slot - 1] ?? 0);
  if (change === "spend" && used >= total) {
    throw new LifeRuleError("NO_SPELL_SLOT_LEFT", "No spell slot of this level is left.");
  }
  if (change === "recover" && used === 0) {
    throw new LifeRuleError("NO_SPELL_SLOT_USED", "No spell slot of this level was used.");
  }
  const next = used + (change === "spend" ? 1 : -1);
  if (slot === "pact") return { ...state, pactSlotsUsed: next };
  return {
    ...state,
    spellSlotsUsed: available.slots.map((_, index) =>
      index === slot - 1 ? next : (state.spellSlotsUsed[index] ?? 0),
    ),
  };
}

// ---------------------------------------------------------------------------
// Money

export const COINS = ["cp", "sp", "ep", "gp", "pp"] as const;
export type Coin = (typeof COINS)[number];
export type Coins = Record<Coin, number>;

/** Value of each coin in copper pieces. */
export const COIN_VALUES_IN_COPPER: Readonly<Record<Coin, number>> = {
  cp: 1,
  sp: 10,
  ep: 50,
  gp: 100,
  pp: 1000,
};

export function totalInCopper(coins: Coins): number {
  return COINS.reduce((total, coin) => total + coins[coin] * COIN_VALUES_IN_COPPER[coin], 0);
}

/**
 * Adds or removes coins. When a coin is missing, change is made from the smallest larger coin
 * available (1 gp → 2 ep, 1 ep → 5 sp…). Refuses if the purse is not enough.
 */
export function changeMoney(coins: Coins, delta: Partial<Coins>): Coins {
  const result = { ...coins };
  for (const coin of COINS) result[coin] += delta[coin] ?? 0;
  if (totalInCopper(result) < 0) {
    throw new LifeRuleError("INSUFFICIENT_FUNDS", "The purse does not contain enough money.");
  }
  COINS.forEach((coin, index) => {
    while (result[coin] < 0) {
      const larger = COINS.slice(index + 1).find((candidate) => result[candidate] > 0);
      if (!larger)
        throw new LifeRuleError("INSUFFICIENT_FUNDS", "The purse does not contain enough money.");
      // A coin is changed into coins of the next smaller size, until reaching `coin`.
      const below = COINS[COINS.indexOf(larger) - 1] ?? coin;
      result[larger] -= 1;
      result[below] += COIN_VALUES_IN_COPPER[larger] / COIN_VALUES_IN_COPPER[below];
    }
  });
  return result;
}

// ---------------------------------------------------------------------------
// Inventory

export interface InventoryEntry {
  slug: string;
  name: string;
  quantity: number;
  weight: number;
  isEquipped: boolean;
}

export function addItem(
  inventory: InventoryEntry[],
  item: Omit<InventoryEntry, "isEquipped">,
): InventoryEntry[] {
  const existing = inventory.find((entry) => entry.slug === item.slug);
  if (existing) {
    return inventory.map((entry) =>
      entry.slug === item.slug ? { ...entry, quantity: entry.quantity + item.quantity } : entry,
    );
  }
  return [...inventory, { ...item, isEquipped: false }];
}

export function removeItem(
  inventory: InventoryEntry[],
  slug: string,
  quantity: number,
): InventoryEntry[] {
  const existing = inventory.find((entry) => entry.slug === slug);
  if (!existing)
    throw new LifeRuleError("ITEM_NOT_IN_INVENTORY", "This item is not in the inventory.");
  if (quantity >= existing.quantity) return inventory.filter((entry) => entry.slug !== slug);
  return inventory.map((entry) =>
    entry.slug === slug ? { ...entry, quantity: entry.quantity - quantity } : entry,
  );
}

export function equipItem(
  inventory: InventoryEntry[],
  slug: string,
  isEquipped: boolean,
): InventoryEntry[] {
  if (!inventory.some((entry) => entry.slug === slug)) {
    throw new LifeRuleError("ITEM_NOT_IN_INVENTORY", "This item is not in the inventory.");
  }
  return inventory.map((entry) => (entry.slug === slug ? { ...entry, isEquipped } : entry));
}
