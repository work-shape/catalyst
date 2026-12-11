export const AGENT_RUN_STATUSES = [
  "queued",
  "running",
  "waiting_for_decision",
  "waiting_for_subagents",
  "cancelling",
  "completed",
  "cancelled",
  "failed"
] as const;
export type AgentRunStatus = (typeof AGENT_RUN_STATUSES)[number];

export const AGENT_RUN_FAILURE_CATEGORIES = [
  "app_error",
  "internal_error",
  "runtime_interrupted",
  "abort_error",
  "unknown_error"
] as const;
export type AgentRunFailureCategory = (typeof AGENT_RUN_FAILURE_CATEGORIES)[number];

export const MESSAGE_FINISH_STATUSES = [
  "completed",
  "cancelled"
] as const satisfies readonly AgentRunStatus[];

export const ENDED_AGENT_RUN_STATUSES = [
  "completed",
  "cancelled",
  "failed"
] as const satisfies readonly AgentRunStatus[];
export type EndedAgentRunStatus = (typeof ENDED_AGENT_RUN_STATUSES)[number];

export const ACTIVE_AGENT_RUN_STATUSES = [
  "queued",
  "running",
  "waiting_for_decision",
  "waiting_for_subagents",
  "cancelling"
] as const satisfies readonly AgentRunStatus[];
