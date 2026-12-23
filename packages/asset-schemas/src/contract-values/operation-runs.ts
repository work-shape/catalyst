export const WAITING_OPERATION_RUN_STATUSES = ["pending_confirmation", "pending_approval"] as const;
export const OPEN_OPERATION_RUN_STATUSES = ["running", ...WAITING_OPERATION_RUN_STATUSES] as const;
export type OpenOperationRunStatus = (typeof OPEN_OPERATION_RUN_STATUSES)[number];

export const OPERATION_RUN_STATUSES = [
  ...OPEN_OPERATION_RUN_STATUSES,
  "done",
  "failed",
  "denied",
  "expired"
] as const;
export type OperationRunStatus = (typeof OPERATION_RUN_STATUSES)[number];

export const OPERATION_ORIGIN_KINDS = [
  "agent",
  "user",
  "cli",
  "mcp",
  "app",
  "workflow",
  "schedule"
] as const;
export type OperationOriginKind = (typeof OPERATION_ORIGIN_KINDS)[number];

export const OPERATION_RUN_DECISION_MODES = [
  "direct",
  "confirmed",
  "approved",
  "declined"
] as const;

export const OPERATION_RUN_DECISION_REASONS = [
  "inherited_approval_not_applied",
  "workflow_publish",
  "approved_by_caller",
  "tool_call"
] as const;
export type OperationRunDecisionReason = (typeof OPERATION_RUN_DECISION_REASONS)[number];

export const OPERATION_DENIAL_REASONS = [
  "no_grant",
  "denied",
  "unknown_action",
  "holder_inactive",
  "holder_not_administrable",
  "user_only",
  "outside_key_scope",
  // An owner-bound right of a person's own MCP server, and the caller is not its owner (PMCP).
  "not_owner"
] as const;
