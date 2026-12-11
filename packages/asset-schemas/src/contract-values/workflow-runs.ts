import type { OperationTarget } from "./callable-operations";

export const WORKFLOW_RUN_STATUSES = [
  "continued",
  "queued",
  "running",
  "waiting",
  "done",
  "failed",
  "cancelled",
  "limit_reached"
] as const;
export type WorkflowRunStatus = (typeof WORKFLOW_RUN_STATUSES)[number];

export const WORKFLOW_RUN_MODES = ["live", "test"] as const satisfies readonly OperationTarget[];
export type WorkflowRunMode = (typeof WORKFLOW_RUN_MODES)[number];

/**
 * Which revision of a Workflow a test run an App's draft started ran (DP-1): its draft, for a
 * tester who may write it, or its published revision.
 */
export const WORKFLOW_TEST_REVISIONS = ["draft", "published"] as const;
export type WorkflowTestRevision = (typeof WORKFLOW_TEST_REVISIONS)[number];

export const WORKFLOW_STEP_RUN_STATUSES = [
  "queued",
  "running",
  "waiting",
  "done",
  "failed",
  "cancelled"
] as const satisfies readonly WorkflowRunStatus[];
export type WorkflowStepRunStatus = (typeof WORKFLOW_STEP_RUN_STATUSES)[number];

export const WORKFLOW_ENDED_STATUSES = [
  "continued",
  "done",
  "failed",
  "cancelled",
  "limit_reached"
] as const satisfies readonly WorkflowRunStatus[];
