/**
 * A small deterministic pseudo-random generator for the seed (MASTERPLAN
 * 8.1): the same seed number always gives the same sequence, so the same
 * options and anchor produce identical rows. It is Mulberry32, a 32-bit
 * generator that is fast and good enough for sample data. Never use it for
 * keys, salts or anything secret: those come from `crypto.randomBytes`.
 */
export interface IRandom {
  /** A float in [0, 1). */
  next: () => number;
  /** An integer in [min, max], both included. */
  int: (min: number, max: number) => number;
  /** One item of a non-empty list. */
  pick: <T>(items: readonly T[]) => T;
  /** One item, chosen in proportion to its weight. */
  weighted: <T>(items: readonly (readonly [T, number])[]) => T;
}

/** Creates a generator from a 32-bit seed. */
export function createRandom(seed: number): IRandom {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number =>
    min + Math.floor(next() * (max - min + 1));

  const pick = <T>(items: readonly T[]): T => {
    const item = items[int(0, items.length - 1)];
    if (item === undefined) {
      throw new Error("pick() needs a non-empty list.");
    }
    return item;
  };

  const weighted = <T>(items: readonly (readonly [T, number])[]): T => {
    const total = items.reduce((sum, [, weight]) => sum + weight, 0);
    let target = next() * total;
    for (const [item, weight] of items) {
      target -= weight;
      if (target < 0) {
        return item;
      }
    }
    throw new Error("weighted() needs at least one positive weight.");
  };

  return { next, int, pick, weighted };
}
