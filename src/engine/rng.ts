/**
 * Pure functional Mulberry32 PRNG.
 * Keeps RNG state serializable inside BattleState for deterministic replays and v0.2 Online sync.
 */
export function nextRandom(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function rollChance(
  state: number,
  probability: number,
): { hit: boolean; nextState: number } {
  if (probability <= 0) return { hit: false, nextState: state };
  if (probability >= 1) return { hit: true, nextState: state };
  const { value, nextState } = nextRandom(state);
  return { hit: value < probability, nextState };
}

export function pickUniqueFromPool<T>(
  state: number,
  pool: readonly T[],
  count: number,
): { items: T[]; nextState: number } {
  const copy = [...pool];
  let rng = state;
  const items: T[] = [];

  for (let i = 0; i < count; i += 1) {
    if (copy.length === 0) {
      // Allow wrap-around only if pool is smaller than requested count
      const fallback = pool[i % pool.length];
      if (fallback !== undefined) items.push(fallback);
      continue;
    }
    const res = nextRandom(rng);
    rng = res.nextState;
    const idx = Math.floor(res.value * copy.length);
    items.push(copy.splice(idx, 1)[0]);
  }

  return { items, nextState: rng };
}
