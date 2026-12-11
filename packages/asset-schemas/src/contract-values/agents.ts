/**
 * Where an asset is offered: every workspace, the selected ones, or every workspace except the
 * selected Shared Workspaces, those made later included. Personal Workspaces follow their own
 * switch with `selected` and `all_except`; no Personal Workspace is excluded one by one.
 */
export const AGENT_AVAILABILITY_MODES = ["all", "selected", "all_except"] as const;
export type AgentAvailabilityMode = (typeof AGENT_AVAILABILITY_MODES)[number];

/**
 * Who uses an agent where it is available (AGENT-USE-1): everyone who may work there, or only
 * those `agent.use` allows on it. Every agent starts at `everyone`.
 */
export const AGENT_USE_SETTINGS = ["everyone", "granted"] as const;
export type AgentUse = (typeof AGENT_USE_SETTINGS)[number];

export const AGENT_EDITABLE_FIELDS = [
  "displayName",
  "description",
  "welcomeMessage",
  "welcomeSubtitle",
  "instructions",
  "modelBindingId",
  "reasoningEffort",
  "maxSteps",
  "toolNames",
  "skillNames",
  "knowledgeBases",
  "initialPrompts"
] as const;
export type AgentEditableField = (typeof AGENT_EDITABLE_FIELDS)[number];

/** Which revision answered an agent preview turn. */
export const AGENT_PREVIEW_SOURCES = ["draft", "live"] as const;
