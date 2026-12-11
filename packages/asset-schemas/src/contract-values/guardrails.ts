/**
 * The immutable machine name of a Guardrail. An approval request keeps it as the id of the
 * check that answered, and its hits are kept under it.
 */
export const GUARDRAIL_NAME_PATTERN = /^[a-z][a-z0-9]*([_-][a-z0-9]+)*$/u;
export const GUARDRAIL_NAME_MAX_LENGTH = 64;

export const GUARDRAIL_OUTCOMES = ["allow", "warn", "require_approval", "block"] as const;
export type GuardrailOutcome = (typeof GUARDRAIL_OUTCOMES)[number];

/** The kinds of a guardrail's check: an RE2 pattern, or a model reading the content. */
export const GUARDRAIL_CHECK_KINDS = ["pattern", "model_judge"] as const;

export const GUARDRAIL_HIT_OUTCOMES = [
  "warn",
  "require_approval",
  "block"
] as const satisfies readonly GuardrailOutcome[];
export type GuardrailHitOutcome = (typeof GUARDRAIL_HIT_OUTCOMES)[number];
