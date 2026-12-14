/**
 * Roll of a die with `sides` faces: returns an integer from 1 to `sides`.
 *
 * It is always passed as a parameter (ARCH-10): the server provides a secure roll
 * (`crypto.randomInt`, SEC-02), tests a predictable one.
 */
export type RollDie = (sides: number) => number;

/**
 * Deterministic source: the same seed always gives the same sequence of results.
 * For tests and demos, never for real rolls: it is predictable.
 *
 * Mulberry32 generator: fast, 32-bit, distribution good enough for dice.
 */
export function createSeededRandom(seed: number): RollDie {
  let state = seed >>> 0;
  return (sides) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296; // in [0, 1)
    return Math.floor(unit * sides) + 1;
  };
}

/**
 * Scripted source: returns the given values, in order. For writing tests such as
 * "the dice land on 3 then 5".
 *
 * @throws Error if the values run out or if a value is impossible for the rolled die.
 */
export function createSequenceRandom(values: readonly number[]): RollDie {
  let index = 0;
  return (sides) => {
    const value = values[index];
    if (value === undefined) {
      throw new Error(`Scripted source exhausted: ${values.length} values already used.`);
    }
    if (!Number.isInteger(value) || value < 1 || value > sides) {
      throw new Error(
        `Impossible scripted value: ${value} for a ${sides}-sided die (roll #${index + 1}).`,
      );
    }
    index += 1;
    return value;
  };
}
