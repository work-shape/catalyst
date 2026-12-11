export const WORKSPACE_COMMAND_STATUSES = [
  "queued",
  "running",
  "cancelling",
  "completed",
  "failed",
  "cancelled"
] as const;
export type WorkspaceCommandStatus = (typeof WORKSPACE_COMMAND_STATUSES)[number];

export const JOB_STATUSES = [
  "queued",
  "running",
  "succeeded",
  "failed",
  "dead",
  "cancelled"
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const LIVE_JOB_STATUSES = ["queued", "running"] as const satisfies readonly JobStatus[];

export const FAILED_JOB_STATUSES = ["failed", "dead"] as const satisfies readonly JobStatus[];
