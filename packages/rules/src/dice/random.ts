/**
 * Tirage d'un dé à `sides` faces : renvoie un entier de 1 à `sides`.
 *
 * Il est toujours passé en paramètre (ARCH-10) : le serveur fournit un tirage sûr
 * (`crypto.randomInt`, SEC-02), les tests un tirage prévisible.
 */
export type RollDie = (sides: number) => number;

/**
 * Source déterministe : la même graine (seed) donne toujours la même suite de résultats.
 * Pour les tests et les démonstrations, jamais pour les vrais jets : elle est prévisible.
 *
 * Générateur Mulberry32 : rapide, 32 bits, répartition suffisante pour des dés.
 */
export function createSeededRandom(seed: number): RollDie {
  let state = seed >>> 0;
  return (sides) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296; // dans [0, 1[
    return Math.floor(unit * sides) + 1;
  };
}

/**
 * Source scriptée : renvoie les valeurs données, dans l'ordre. Pour écrire des tests du type
 * « les dés tombent sur 3 puis 5 ».
 *
 * @throws Error si les valeurs sont épuisées ou si une valeur est impossible pour le dé lancé.
 */
export function createSequenceRandom(values: readonly number[]): RollDie {
  let index = 0;
  return (sides) => {
    const value = values[index];
    if (value === undefined) {
      throw new Error(`Source scriptée épuisée : ${values.length} valeurs déjà utilisées.`);
    }
    if (!Number.isInteger(value) || value < 1 || value > sides) {
      throw new Error(
        `Valeur scriptée impossible : ${value} pour un dé à ${sides} faces (lancer n° ${index + 1}).`,
      );
    }
    index += 1;
    return value;
  };
}
