export const WORKFLOW_STEP_TYPES = [
  "trigger",
  "operation",
  "loop",
  "code",
  "output",
  "agent",
  "notify",
  /** Starts another Workflow as a child run and waits for it. */
  "workflow",
  "condition",
  "parallel"
] as const;
export type WorkflowStepType = (typeof WORKFLOW_STEP_TYPES)[number];

/**
 * The step types this release executes. The engine accepts no definition that names another,
 * and the interface offers no other in its palette (workflow-canvas 9.6). A list of its own, so
 * it can be narrower than `WORKFLOW_STEP_TYPES` while a known type is not run yet.
 */
export const WORKFLOW_EXECUTED_STEP_TYPES = [...WORKFLOW_STEP_TYPES] as const;

export const WORKFLOW_RESERVED_STEP_TYPES = [] as const;

export const NOTIFY_CHANNELS = ["inbox", "mail"] as const;

/**
 * What an operation step's facts name as its source (`stepFacts`, workflow-canvas.md 9.8). A
 * step on `mail.send` names its sender as `mail_sender`, with the sender's icon key as
 * `service` (`MAIL_SENDER_SYSTEM_ICON`, or a Connection's service).
 */
export const WORKFLOW_STEP_SOURCE_KINDS = [
  "connection",
  "data_store",
  "knowledge_base",
  "workflow",
  "mail_sender",
  "other"
] as const;
export type WorkflowStepSourceKind = (typeof WORKFLOW_STEP_SOURCE_KINDS)[number];
export type NotifyChannel = (typeof NOTIFY_CHANNELS)[number];

/** A Workflow automates a process unless it fills or processes data. */
export const WORKFLOW_KINDS = ["process", "data"] as const;
export type WorkflowKind = (typeof WORKFLOW_KINDS)[number];

/** Wire formats for a streamed Workflow result dataset. */
export const WORKFLOW_DATASET_DOWNLOAD_FORMATS = ["jsonl", "csv"] as const;
export type WorkflowDatasetDownloadFormat = (typeof WORKFLOW_DATASET_DOWNLOAD_FORMATS)[number];

/**
 * What `workflows.capabilities` says of a setting's number: bytes, a count, seconds, minutes,
 * CPUs, or a duration written as text such as `7d`.
 */
export const WORKFLOW_CAPABILITY_UNITS = [
  "bytes",
  "count",
  "seconds",
  "minutes",
  "cpus",
  "duration"
] as const;
export type WorkflowCapabilityUnit = (typeof WORKFLOW_CAPABILITY_UNITS)[number];

/**
 * Whether the instance runs code steps: `available` where it has a sandbox and a command
 * worker, `no_sandbox` where a code step would fail at once.
 */
export const WORKFLOW_CODE_STEP_AVAILABILITY = ["available", "no_sandbox"] as const;

/** How the runner image's package manifest was read at startup (EW-PKG). */
export const WORKFLOW_PACKAGE_MANIFEST_STATES = ["available", "missing", "invalid"] as const;
