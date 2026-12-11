export const AUDIT_ACTOR_KINDS = ["user", "assistant", "service", "system"] as const;

export const AUDIT_TIERS = ["governance", "workflow", "runtime", "telemetry"] as const;

export const AUDIT_OUTCOMES = ["success", "failed", "denied", "warning"] as const;
export type AuditOutcome = (typeof AUDIT_OUTCOMES)[number];

export const AUDIT_EVENT_STATUSES = [
  "success",
  "failed",
  "denied"
] as const satisfies readonly AuditOutcome[];
export type AuditEventStatus = (typeof AUDIT_EVENT_STATUSES)[number];
