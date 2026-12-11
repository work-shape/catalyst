export const MODEL_USAGE_TIERS = [
  "very_low",
  "low",
  "moderate",
  "elevated",
  "high",
  "very_high"
] as const;
export type ModelUsageTier = (typeof MODEL_USAGE_TIERS)[number];

export const MODEL_USAGE_EVENT_STATUSES = ["pending", "settled", "failed", "abandoned"] as const;
export type ModelUsageEventStatus = (typeof MODEL_USAGE_EVENT_STATUSES)[number];

export const MODEL_USAGE_SOURCES = ["provider_reported", "not_reported", "estimated"] as const;
export type ModelUsageSource = (typeof MODEL_USAGE_SOURCES)[number];

export const USAGE_COST_STATUSES = ["settled", "incomplete", "unpriced"] as const;

/**
 * Why a run went on with its binding's fallback, as the person reads it: the model was
 * overloaded (`rate_limit`) or could not be reached (`unavailable`: a server error, a timeout or
 * a lost connection, or a request the model's route refused as it was).
 */
export const MODEL_FALLBACK_REASONS = ["rate_limit", "unavailable"] as const;
export type ModelFallbackReason = (typeof MODEL_FALLBACK_REASONS)[number];
