const LOOKUP_WINDOW_MS = 5 * 60 * 1000;
const LOOKUP_LIMIT = 60;
const MAX_TRACKED_ACTORS = 1000;

const lookupBuckets = new Map<string, { count: number; resetAt: number }>();

function pruneBuckets(now: number) {
  for (const [key, bucket] of lookupBuckets) {
    if (bucket.resetAt <= now) lookupBuckets.delete(key);
  }
  // Still over the cap with active buckets: evict the oldest entries.
  while (lookupBuckets.size > MAX_TRACKED_ACTORS) {
    const oldest = lookupBuckets.keys().next().value;
    if (oldest === undefined) break;
    lookupBuckets.delete(oldest);
  }
}

export function checkInventoryLookupRateLimit(actorId: string) {
  const now = Date.now();
  if (lookupBuckets.size >= MAX_TRACKED_ACTORS && !lookupBuckets.has(actorId)) {
    pruneBuckets(now);
  }
  const bucket = lookupBuckets.get(actorId);

  if (!bucket || bucket.resetAt <= now) {
    lookupBuckets.set(actorId, { count: 1, resetAt: now + LOOKUP_WINDOW_MS });
    return { ok: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= LOOKUP_LIMIT) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { ok: true, retryAfterSeconds: 0 };
}
