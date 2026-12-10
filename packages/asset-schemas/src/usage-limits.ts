/** The UTC counter windows, metrics and scopes a model usage refusal may name. */
export const MODEL_USAGE_LIMIT_PERIODS = ["day", "month"] as const;
export const MODEL_USAGE_LIMIT_METRICS = ["modelCallCount", "tokens", "costMicros"] as const;
export const MODEL_USAGE_LIMIT_SCOPES = ["instance", "user", "system", "workspace"] as const;

/**
 * Where an admin sets a spend limit (LU-2): the instance, one default for every shared
 * workspace and one for every user, and a value for one workspace or one user that replaces
 * that default. A role's value (LIMIT-ROLE-1) is the limit of each person who holds it and has
 * no value of their own; per period, the highest value their roles set replaces the user
 * default's, and a period none of them sets keeps the default's.
 */
export const USAGE_SPEND_LIMIT_LEVELS = [
  "instance",
  "workspace_default",
  "workspace",
  "user_default",
  "user",
  "role"
] as const;

/** The limit that refused a call: its period, what it counts, and whose counter it is. */
export type ModelUsageRefusal = {
  period: (typeof MODEL_USAGE_LIMIT_PERIODS)[number];
  metric: (typeof MODEL_USAGE_LIMIT_METRICS)[number];
  /**
   * `user`: the person's own calls. `system`: the calls the product makes for a person, or
   * those no person made. `workspace`: the calls inside one shared workspace. `instance`: the
   * spend budget everyone shares.
   */
  scope: (typeof MODEL_USAGE_LIMIT_SCOPES)[number];
};

/** The workspace key every Personal Workspace shares in the usage sums (LU-3): one row. */
export const PERSONAL_WORKSPACES_KEY = "personal";

/**
 * The agent key every person's own agent ("Only me") shares in the usage of a shared workspace:
 * the team's Owners and the Usage page see that someone's own agent was used there, never which.
 * No agent the Studio names starts with a colon.
 */
export const PERSONAL_AGENTS_KEY = ":personal";

/**
 * The start of the agent key of a call no agent made, which the Breakdown by agent groups by
 * what the product made it for (`:purpose:knowledge_page_reading`), not as one unnamed row.
 */
export const USAGE_PURPOSE_AGENT_KEY_PREFIX = ":purpose:";

/**
 * The workspace keys of usage no workspace owns whose purpose says what it was: the Breakdown
 * by workspace groups it under these named rows, not as unattributed. Indexing of an instance's
 * Knowledge Base, an instance's Workflow, a guardrail check outside any workspace, and the
 * rows written before the events named their owner. No workspace id starts with a colon.
 */
export const USAGE_UNOWNED_WORKSPACE_KEYS = {
  knowledgeBases: ":knowledge_bases",
  workflows: ":workflows",
  guardrailChecks: ":guardrail_checks"
} as const;

/** What the Breakdown of the Usage page groups by (LU-3, limits spec 3.3, view 2). */
export const USAGE_BREAKDOWN_DIMENSIONS = [
  "workspace",
  "agent",
  "app",
  "workflow",
  "model",
  "origin"
] as const;

/**
 * Where usage came from (limits spec 3.2): a conversation, an App, a Workflow, Knowledge Base
 * ingestion, or a call the product made for itself, such as a title or a guardrail check.
 */
export const USAGE_ORIGINS = [
  "conversation",
  "app",
  "workflow",
  "knowledge_base",
  "system"
] as const;
