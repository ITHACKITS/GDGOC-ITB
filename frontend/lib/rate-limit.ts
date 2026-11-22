/**
 * In-memory sliding-window rate limiter with bounded bucket eviction
 * for enterprise brute-force and API abuse protection.
 */

interface Bucket {
  timestamps: number[];
  lockedUntil?: number;
}

const MAX_BUCKETS = 5_000;
const buckets = new Map<string, Bucket>();

function pruneBuckets(now: number, maxAgeMs: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets.entries()) {
    const newest = bucket.timestamps[bucket.timestamps.length - 1] ?? 0;
    const lockExpired = !bucket.lockedUntil || bucket.lockedUntil <= now;
    if (lockExpired && now - newest > maxAgeMs) {
      buckets.delete(key);
    }
  }
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSec: number;
}

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  lockoutMs?: number;
}): RateLimitResult {
  if (process.env.VITEST === "true" && !params.key.startsWith("test:")) {
    return { allowed: true, remaining: params.limit, retryAfterSec: 0 };
  }

  const now = Date.now();
  pruneBuckets(now, Math.max(params.windowMs, params.lockoutMs ?? 0));

  const existing = buckets.get(params.key) ?? { timestamps: [] };

  if (existing.lockedUntil && existing.lockedUntil > now) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.lockedUntil - now) / 1000)),
    };
  }

  const cutoff = now - params.windowMs;
  existing.timestamps = existing.timestamps.filter((t) => t > cutoff);

  if (existing.timestamps.length >= params.limit) {
    if (params.lockoutMs) {
      existing.lockedUntil = now + params.lockoutMs;
    }
    buckets.set(params.key, existing);
    const oldest = existing.timestamps[0] ?? now;
    const waitMs = existing.lockedUntil
      ? existing.lockedUntil - now
      : Math.max(1000, oldest + params.windowMs - now);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)),
    };
  }

  existing.timestamps.push(now);
  buckets.set(params.key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - existing.timestamps.length),
    retryAfterSec: 0,
  };
}

export function resetRateLimitKey(key: string): void {
  buckets.delete(key);
}
