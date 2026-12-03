export function createSlidingLimit(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  const recent = (key: string, now: number) => {
    const kept = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
    if (kept.length === 0) hits.delete(key); else hits.set(key, kept);
    return kept;
  };
  return {
    exceeded: (key: string, now: number) => recent(key, now).length >= limit,
    record: (key: string, now: number) => { hits.set(key, [...recent(key, now), now]); },
    reset: () => { hits.clear(); },
  };
}

export type SlidingLimit = ReturnType<typeof createSlidingLimit>;
