export type RateLimitEndpointTier =
  | "public"
  | "search"
  | "login"
  | "signup"
  | "passwordReset"
  | "upload"
  | "email"
  | "expensive"
  | "admin";

export interface EndpointLimitRule {
  requests: number;
  windowMs: number;
  cost: number;
  maxConcurrent?: number;
}

/**
 * Centralized rate-limit policy configuration.
 * All application endpoints read limits from here instead of hard-coding numbers.
 */
export const RATE_LIMITS = {
  globalIp: {
    sustainedRequests: 60,
    sustainedWindowMs: 60_000,
    burstRequests: 10,
    burstWindowMs: 1_000,
  },
  authenticatedUser: {
    requests: 300,
    windowMs: 60_000,
  },
  budgets: {
    userPointsPerHour: 1_000,
    adminPointsPerHour: 10_000,
    windowMs: 60 * 60_000,
  },
  concurrency: {
    perUser: 10,
    perExpensiveEndpoint: 2,
  },
  endpoints: {
    public: { requests: 60, windowMs: 60_000, cost: 1 },
    search: { requests: 60, windowMs: 60_000, cost: 2 },
    login: { requests: 5, windowMs: 15 * 60_000, cost: 5 },
    signup: { requests: 5, windowMs: 60 * 60_000, cost: 10 },
    passwordReset: { requests: 3, windowMs: 60 * 60_000, cost: 10 },
    upload: { requests: 10, windowMs: 60 * 60_000, cost: 10, maxConcurrent: 2 },
    email: { requests: 5, windowMs: 60 * 60_000, cost: 15, maxConcurrent: 2 },
    expensive: { requests: 30, windowMs: 60_000, cost: 5, maxConcurrent: 4 },
    admin: { requests: 60, windowMs: 60_000, cost: 1 },
  } satisfies Record<RateLimitEndpointTier, EndpointLimitRule>,
} as const;
