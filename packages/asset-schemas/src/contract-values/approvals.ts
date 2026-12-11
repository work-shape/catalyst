import type { GuardrailOutcome } from "./guardrails";

export const APPROVAL_REQUEST_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "changes_requested",
  "superseded",
  "withdrawn",
  "reverted"
] as const;
export type ApprovalRequestStatus = (typeof APPROVAL_REQUEST_STATUSES)[number];

export const APPROVAL_CHECK_STATUSES = ["passed", "warned", "blocked"] as const;

export const APPROVAL_EXECUTIONS = [
  "queued",
  "done",
  "failed",
  "interrupted",
  "refused",
  "expired",
  // A confirmation in the Inbox whose Allow left the call waiting for an approver: it ended
  // here, and the call waits as the approval request `approvalRequestId` of `applyResult`.
  "held"
] as const;
export type ApprovalExecution = (typeof APPROVAL_EXECUTIONS)[number];

export const DECIDED_APPROVAL_REQUEST_STATUSES = [
  "approved",
  "rejected",
  "changes_requested",
  "superseded",
  "withdrawn",
  "reverted"
] as const satisfies readonly ApprovalRequestStatus[];

export const ENDED_APPROVAL_EXECUTIONS = [
  "done",
  "failed",
  "interrupted",
  "refused",
  "expired",
  "held"
] as const satisfies readonly ApprovalExecution[];

export const APPROVAL_CHECK_FAILURE_OUTCOMES = [
  "warn",
  "block"
] as const satisfies readonly GuardrailOutcome[];
