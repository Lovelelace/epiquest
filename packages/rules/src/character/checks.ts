import type { DiceGroupRoll } from "../dice/evaluate.js";
import type { RollDie } from "../dice/random.js";
import { rollDice } from "../dice/roll.js";

export const D20_SIDES = 20;

/** Jet de d20 normal, avec avantage (le meilleur de 2d20) ou avec désavantage (le pire). */
export type D20Mode = "normal" | "advantage" | "disadvantage";

/**
 * Jet de la fiche, au format du moteur de dés : expression canonique, total, détail de chaque
 * groupe de dés (dés gardés, écartés) et texte lisible (`2d20kh1 [15, (9)] + 5 = 20`).
 */
export interface RollResult {
  expression: string;
  total: number;
  groups: DiceGroupRoll[];
  detail: string;
}

function withModifier(dice: string, modifier: number): string {
  if (modifier === 0) return dice;
  return modifier > 0 ? `${dice} + ${modifier}` : `${dice} - ${Math.abs(modifier)}`;
}

const D20_BY_MODE: Record<D20Mode, string> = {
  normal: "1d20",
  advantage: "2d20kh1",
  disadvantage: "2d20kl1",
};

/**
 * Jet de d20 plus un modificateur : test de caractéristique, sauvegarde, compétence, attaque,
 * initiative. Avec avantage, le moteur lance 2d20 et garde le meilleur.
 *
 * @throws RangeError si `rollDie` renvoie une valeur impossible.
 */
export function rollCheck(
  rollDie: RollDie,
  modifier: number,
  mode: D20Mode = "normal",
): RollResult {
  const { expression, total, groups, detail } = rollDice(
    withModifier(D20_BY_MODE[mode], modifier),
    rollDie,
  );
  return { expression, total, groups, detail };
}

/**
 * Jet de dégâts : les dés de l'arme ou du sort, dans toute la notation du moteur (`1d8`,
 * `2d6 + 1d4`…), plus un modificateur. Les dégâts ne descendent pas sous 0 : le détail le dit.
 *
 * @throws DiceSyntaxError si les dés ne sont pas une expression valide.
 * @throws RangeError si `rollDie` renvoie une valeur impossible.
 */
export function rollDamage(rollDie: RollDie, damageDice: string, modifier: number): RollResult {
  const { expression, total, groups, detail } = rollDice(
    withModifier(damageDice.trim(), modifier),
    rollDie,
  );
  if (total >= 0) return { expression, total, groups, detail };
  return { expression, total: 0, groups, detail: `${detail}, dégâts ramenés à 0` };
}
