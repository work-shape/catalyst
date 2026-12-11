/**
 * The bounds of a `webhook` trigger. A request is at most `maxBodyBytes`, its timestamp at most
 * `toleranceMs` away from the instance's clock, its nonce used once, and a Workflow accepts
 * `perMinute` requests a minute unless its trigger sets its own, up to `perMinuteMax`.
 */
export const WORKFLOW_WEBHOOK_LIMITS = {
  maxBodyBytes: 256 * 1_024,
  toleranceMs: 5 * 60_000,
  perMinute: 60,
  perMinuteMax: 600,
  nonceMaxLength: 200
} as const;

/** The headers of a signed webhook request. */
export const WORKFLOW_WEBHOOK_HEADERS = {
  timestamp: "catalyst-webhook-timestamp",
  nonce: "catalyst-webhook-nonce",
  signature: "catalyst-webhook-signature"
} as const;

export const WORKFLOW_TRIGGER_KINDS = [
  "manual",
  "schedule",
  "parent",
  "outside",
  "webhook",
  "platform_event",
  "connector_event"
] as const;
export type WorkflowTriggerKind = (typeof WORKFLOW_TRIGGER_KINDS)[number];

/** Changes a connector event poll reports for its direct subjects. */
export const CONNECTOR_EVENT_CHANGES = ["added", "removed"] as const;
/** The projection of a persisted connector watch on its Workflow page. */
export const CONNECTOR_EVENT_WATCH_STATES = [
  "starting",
  "watching",
  "settling",
  "paused",
  "failing"
] as const;
export type ConnectorEventWatchState = (typeof CONNECTOR_EVENT_WATCH_STATES)[number];
