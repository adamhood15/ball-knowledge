export interface RecentResults<Result> {
  /** The recent result for this key, or a new one from `load`. Failures aren't remembered. */
  get(key: string, load: () => Promise<Result>): Promise<Result>;
}

/**
 * Remembers results in this server's memory for a short time, and shares one load between everyone
 * who asks while it's running.
 */
export function createRecentResults<Result>({
  rememberForMs,
  now = Date.now,
}: {
  rememberForMs: number;
  now?: () => number;
}): RecentResults<Result> {
  const recentByKey = new Map<string, { result: Promise<Result>; loadedAtMs: number }>();

  return {
    get(key, load) {
      for (const [recentKey, { loadedAtMs }] of recentByKey) {
        if (now() - loadedAtMs >= rememberForMs) recentByKey.delete(recentKey);
      }
      const recent = recentByKey.get(key);
      if (recent) return recent.result;

      const entry = { result: load(), loadedAtMs: now() };
      recentByKey.set(key, entry);
      entry.result.catch(() => {
        if (recentByKey.get(key) === entry) recentByKey.delete(key);
      });
      return entry.result;
    },
  };
}
