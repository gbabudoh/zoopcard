import { NextResponse } from "next/server";
import { RATE_LIMITS, type RateLimitEndpointTier } from "@/lib/rate-limit-config";

interface TokenBucket {
  tokens: number;
  lastRefillMs: number;
}

interface SlidingBucket {
  timestamps: number[];
}

const tokenBuckets = new Map<string, TokenBucket>();
const slidingBuckets = new Map<string, SlidingBucket>();
const activeConcurrency = new Map<string, number>();

// Live telemetry counters for Admin Security Console
let total429Count = 0;
const limitedByIp = new Map<string, number>();
const limitedByUser = new Map<string, number>();
const limitedByEndpoint = new Map<string, number>();

let lastPrune = Date.now();
function pruneIfNeeded(now: number) {
  if (now - lastPrune < 60_000) return;
  lastPrune = now;
  for (const [k, b] of tokenBuckets.entries()) {
    if (now - b.lastRefillMs > 60 * 60_000) tokenBuckets.delete(k);
  }
  for (const [k, b] of slidingBuckets.entries()) {
    const fresh = b.timestamps.filter((t) => now - t < 60 * 60_000);
    if (fresh.length === 0) slidingBuckets.delete(k);
    else b.timestamps = fresh;
  }
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
  reason?: string;
}

/**
 * Token-bucket rate limiter: supports smooth burst tolerance + sustained rate.
 */
export function consumeTokenBucket(
  key: string,
  capacity: number,
  windowMs: number,
  cost = 1
): RateLimitResult {
  const now = Date.now();
  pruneIfNeeded(now);

  const refillRatePerMs = capacity / windowMs;
  const bucket = tokenBuckets.get(key) ?? { tokens: capacity, lastRefillMs: now };
  const elapsed = Math.max(0, now - bucket.lastRefillMs);
  bucket.tokens = Math.min(capacity, bucket.tokens + elapsed * refillRatePerMs);
  bucket.lastRefillMs = now;

  if (bucket.tokens < cost) {
    const needed = cost - bucket.tokens;
    const retryAfterSec = Math.max(1, Math.ceil(needed / refillRatePerMs / 1000));
    tokenBuckets.set(key, bucket);
    return {
      allowed: false,
      limit: capacity,
      remaining: 0,
      retryAfterSec,
    };
  }

  bucket.tokens -= cost;
  tokenBuckets.set(key, bucket);
  return {
    allowed: true,
    limit: capacity,
    remaining: Math.max(0, Math.floor(bucket.tokens)),
    retryAfterSec: 0,
  };
}

/**
 * Backwards-compatible sliding-window rate check.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  pruneIfNeeded(now);

  const bucket = slidingBuckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    slidingBuckets.set(key, bucket);
    return { allowed: false, limit, remaining: 0, retryAfterSec };
  }

  bucket.timestamps.push(now);
  slidingBuckets.set(key, bucket);
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}

function record429(ip: string, userId: string | null | undefined, endpoint: string) {
  total429Count += 1;
  if (ip) limitedByIp.set(ip, (limitedByIp.get(ip) ?? 0) + 1);
  if (userId) limitedByUser.set(userId, (limitedByUser.get(userId) ?? 0) + 1);
  limitedByEndpoint.set(endpoint, (limitedByEndpoint.get(endpoint) ?? 0) + 1);
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(result.retryAfterSec),
    ...(result.retryAfterSec > 0 ? { "Retry-After": String(result.retryAfterSec) } : {}),
  };
}

export function rateLimitResponse(
  retryAfterSec: number,
  message?: string,
  result?: RateLimitResult
) {
  const headers = result
    ? rateLimitHeaders(result)
    : {
        "Retry-After": String(retryAfterSec),
        "RateLimit-Remaining": "0",
        "RateLimit-Reset": String(retryAfterSec),
      };
  return NextResponse.json(
    {
      error: message ?? "Too many requests. Please slow down and try again shortly.",
    },
    { status: 429, headers }
  );
}

/**
 * Multi-dimensional rate limit + burst + cost budget + concurrency guard.
 * Enforces IP (burst + sustained), authenticated user, cost budget, endpoint tier,
 * and simultaneous request concurrency.
 */
export function enforceSecurityRateLimit(params: {
  tier: RateLimitEndpointTier;
  endpoint: string;
  ip: string;
  userId?: string | null;
  accountKey?: string | null;
  isAdmin?: boolean;
}): {
  allowed: boolean;
  response?: NextResponse;
  headers: Record<string, string>;
  release: () => void;
} {
  const { tier, endpoint, ip, userId, accountKey, isAdmin } = params;
  const rule = RATE_LIMITS.endpoints[tier];
  const noop = () => {};

  // 1. Global IP burst (10 req/sec) + sustained (60 req/min)
  const ipBurst = consumeTokenBucket(
    `ip-burst:${ip}`,
    RATE_LIMITS.globalIp.burstRequests,
    RATE_LIMITS.globalIp.burstWindowMs,
    1
  );
  if (!ipBurst.allowed) {
    record429(ip, userId, endpoint);
    return {
      allowed: false,
      response: rateLimitResponse(ipBurst.retryAfterSec, undefined, ipBurst),
      headers: rateLimitHeaders(ipBurst),
      release: noop,
    };
  }

  const ipSustained = consumeTokenBucket(
    `ip-sustained:${ip}`,
    RATE_LIMITS.globalIp.sustainedRequests,
    RATE_LIMITS.globalIp.sustainedWindowMs,
    1
  );
  if (!ipSustained.allowed) {
    record429(ip, userId, endpoint);
    return {
      allowed: false,
      response: rateLimitResponse(ipSustained.retryAfterSec, undefined, ipSustained),
      headers: rateLimitHeaders(ipSustained),
      release: noop,
    };
  }

  // 2. Authenticated user sustained (300/min) + hourly cost budget (1000 pts/hr)
  if (userId) {
    const userSustained = consumeTokenBucket(
      `user-sustained:${userId}`,
      RATE_LIMITS.authenticatedUser.requests,
      RATE_LIMITS.authenticatedUser.windowMs,
      1
    );
    if (!userSustained.allowed) {
      record429(ip, userId, endpoint);
      return {
        allowed: false,
        response: rateLimitResponse(userSustained.retryAfterSec, undefined, userSustained),
        headers: rateLimitHeaders(userSustained),
        release: noop,
      };
    }

    const budgetLimit = isAdmin
      ? RATE_LIMITS.budgets.adminPointsPerHour
      : RATE_LIMITS.budgets.userPointsPerHour;
    const budgetCheck = consumeTokenBucket(
      `budget:${userId}`,
      budgetLimit,
      RATE_LIMITS.budgets.windowMs,
      rule.cost
    );
    if (!budgetCheck.allowed) {
      record429(ip, userId, endpoint);
      return {
        allowed: false,
        response: rateLimitResponse(
          budgetCheck.retryAfterSec,
          "Hourly API quota exceeded. Please wait before performing more actions.",
          budgetCheck
        ),
        headers: rateLimitHeaders(budgetCheck),
        release: noop,
      };
    }
  }

  // 3. Endpoint-specific limit keyed by account+IP (auth) or userId/IP
  const actorKey = accountKey
    ? `${accountKey}:${ip}`
    : userId
    ? `u:${userId}`
    : `ip:${ip}`;
  const epResult = consumeTokenBucket(
    `ep:${endpoint}:${actorKey}`,
    rule.requests,
    rule.windowMs,
    1
  );
  if (!epResult.allowed) {
    record429(ip, userId, endpoint);
    return {
      allowed: false,
      response: rateLimitResponse(epResult.retryAfterSec, undefined, epResult),
      headers: rateLimitHeaders(epResult),
      release: noop,
    };
  }

  // 4. Concurrency limit (per-user & per-expensive-endpoint)
  const userConcKey = `conc:user:${userId ?? ip}`;
  const userConc = activeConcurrency.get(userConcKey) ?? 0;
  if (userConc >= RATE_LIMITS.concurrency.perUser) {
    record429(ip, userId, endpoint);
    const r: RateLimitResult = {
      allowed: false,
      limit: RATE_LIMITS.concurrency.perUser,
      remaining: 0,
      retryAfterSec: 2,
    };
    return {
      allowed: false,
      response: rateLimitResponse(2, "Too many simultaneous requests.", r),
      headers: rateLimitHeaders(r),
      release: noop,
    };
  }

  const maxEpConc =
    "maxConcurrent" in rule && typeof rule.maxConcurrent === "number"
      ? rule.maxConcurrent
      : null;
  const epConcKey = `conc:ep:${endpoint}:${userId ?? ip}`;
  const epConc = maxEpConc ? activeConcurrency.get(epConcKey) ?? 0 : 0;
  if (maxEpConc && epConc >= maxEpConc) {
    record429(ip, userId, endpoint);
    const r: RateLimitResult = {
      allowed: false,
      limit: maxEpConc,
      remaining: 0,
      retryAfterSec: 3,
    };
    return {
      allowed: false,
      response: rateLimitResponse(3, "Too many concurrent operations on this endpoint.", r),
      headers: rateLimitHeaders(r),
      release: noop,
    };
  }

  activeConcurrency.set(userConcKey, userConc + 1);
  if (maxEpConc) activeConcurrency.set(epConcKey, epConc + 1);

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const curUser = activeConcurrency.get(userConcKey) ?? 1;
    if (curUser <= 1) activeConcurrency.delete(userConcKey);
    else activeConcurrency.set(userConcKey, curUser - 1);

    if (maxEpConc) {
      const curEp = activeConcurrency.get(epConcKey) ?? 1;
      if (curEp <= 1) activeConcurrency.delete(epConcKey);
      else activeConcurrency.set(epConcKey, curEp - 1);
    }
  };

  return {
    allowed: true,
    headers: rateLimitHeaders(epResult),
    release,
  };
}

export function getRateLimitTelemetry() {
  const sortTop = (map: Map<string, number>) =>
    Array.from(map.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

  return {
    total429Count,
    activeConcurrentRequests: Array.from(activeConcurrency.values()).reduce((a, b) => a + b, 0),
    topLimitedIps: sortTop(limitedByIp),
    topLimitedUsers: sortTop(limitedByUser),
    topLimitedEndpoints: sortTop(limitedByEndpoint),
  };
}
