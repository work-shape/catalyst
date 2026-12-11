import type { GrantScopeKind } from "./grants";
import type { OperationRunStatus } from "./operation-runs";

/**
 * Sharing an asset up the ladder (SHARE-1): its rungs, Nur ich (a Personal Workspace), Team (a
 * Shared Workspace) and Alle (the instance); whether a move is made at once or as a request; how
 * it ended; and who edits and uses the asset at its new owner.
 */
export const ASSET_OWNER_RUNGS = ["personal", "team", "everyone"] as const;
export type AssetOwnerRung = (typeof ASSET_OWNER_RUNGS)[number];
export const ASSET_MOVE_PATHS = ["direct", "request"] as const;
export type AssetMovePath = (typeof ASSET_MOVE_PATHS)[number];
export const ASSET_MOVE_STATUSES = ["moved", "requested"] as const;
export type AssetMoveStatus = (typeof ASSET_MOVE_STATUSES)[number];
export const ASSET_MOVE_EDITORS = ["workspace_builders", "instance_builders"] as const;
export type AssetMoveEditors = (typeof ASSET_MOVE_EDITORS)[number];
export const ASSET_MOVE_USERS = ["workspace_members", "everyone_where_offered"] as const;
export type AssetMoveUsers = (typeof ASSET_MOVE_USERS)[number];

export const SKILL_CHANGE_TYPES = ["replace", "add", "new_resource"] as const;
export type SkillChangeType = (typeof SKILL_CHANGE_TYPES)[number];

export const APP_MODES = ["published", "draft"] as const;
export type AppMode = (typeof APP_MODES)[number];

export const ASSET_NAME_REFUSAL_REASONS = ["name_invalid", "name_taken"] as const;

export const ASSET_SYNC_CHANGE_TYPES = ["put", "delete"] as const;

export const ASSET_LIFECYCLES = ["active", "draft_published"] as const;
export type AssetLifecycle = (typeof ASSET_LIFECYCLES)[number];

export const ASSET_REPRESENTATIONS = ["config", "files"] as const;
export type AssetRepresentation = (typeof ASSET_REPRESENTATIONS)[number];

export const CONFIG_ASSET_KINDS = ["agent", "skill"] as const;
export type ConfigAssetKind = (typeof CONFIG_ASSET_KINDS)[number];

export const CONFIG_ASSET_CHANGE_OPERATIONS = ["create", "update", "delete", "revert"] as const;

export const ASSET_REPO_BUNDLE_KINDS = ["full", "incremental"] as const;

export const STRUCTURED_DATA_REVIEW_REASONS = ["uncertain", "conflicting"] as const;

export const ASSET_OWNER_KINDS = [
  "instance",
  "workspace"
] as const satisfies readonly GrantScopeKind[];

export const APP_ACTION_CALL_STATUSES = [
  "done",
  "pending_approval"
] as const satisfies readonly OperationRunStatus[];

/** Published assets that consume Connections or stored data. Agents hold tools separately. */
export const PUBLISHED_DATA_CONSUMER_KINDS = ["app", "workflow", "knowledge_base"] as const;
export type PublishedDataConsumerKind = (typeof PUBLISHED_DATA_CONSUMER_KINDS)[number];
