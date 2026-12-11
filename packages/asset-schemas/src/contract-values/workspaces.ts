export const WORKSPACE_FILE_KINDS = ["page", "upload", "generated_file"] as const;

export const WORKSPACE_VISIBILITIES = ["discoverable", "private"] as const;
export type WorkspaceVisibility = (typeof WORKSPACE_VISIBILITIES)[number];

export const WORKSPACE_MEMBERSHIP_ROLES = ["owner", "admin", "member"] as const;
export type WorkspaceMembershipRole = (typeof WORKSPACE_MEMBERSHIP_ROLES)[number];

export const WORKSPACE_ACCENT_COLORS = [
  "garnet",
  "ruby",
  "mahogany",
  "copper",
  "amber",
  "olive",
  "jade",
  "emerald",
  "teal",
  "turquoise",
  "azure",
  "sapphire",
  "indigo",
  "violet",
  "magenta",
  "rose",
  "stone",
  "slate"
] as const;
export type WorkspaceAccentColor = (typeof WORKSPACE_ACCENT_COLORS)[number];

export const COLLABORATION_WORKSPACE_KINDS = ["personal", "shared"] as const;
export type CollaborationWorkspaceKind = (typeof COLLABORATION_WORKSPACE_KINDS)[number];

export const WORKSPACE_ACCESS_STATES = ["member", "request_pending", "can_request"] as const;

/** The two bundles a member of a Shared Workspace holds one by one (AP-3). */
export const WORKSPACE_BUNDLES = ["builder", "publisher"] as const;
export type WorkspaceBundle = (typeof WORKSPACE_BUNDLES)[number];

/**
 * Where a member stands with one bundle on the Members screen: held through a row in this
 * workspace, held some other way (a role, a group or the whole instance), asked for, or not.
 */
export const MEMBER_BUNDLE_STATES = ["none", "requested", "held", "inherited"] as const;
export type MemberBundleState = (typeof MEMBER_BUNDLE_STATES)[number];

/** What the caller's switch does to one bundle of one member. */
export const MEMBER_BUNDLE_CHANGES = ["grant", "request", "revoke", "withdraw"] as const;
export type MemberBundleChange = (typeof MEMBER_BUNDLE_CHANGES)[number];

export const WORKSPACE_SECTIONS = ["agents", "apps"] as const;

/** Instance resources whose use may be inherited through workspace availability. */
export const WORKSPACE_USE_ASSET_KINDS = ["knowledge_base", "connection"] as const;

/**
 * The kinds of right, the part of an action before its dot, of the asset kinds a workspace can
 * own: those whose registered `owners` include `workspace`. A form page holds an App's rights,
 * so `app` stands for it too. The workspace bundles expand their verbs on these alone, so a kind
 * no workspace can own, such as a Connection, is in neither bundle (PMCP-1). A kind a later
 * release lets a workspace own is added here, and a test holds this list to the registry.
 */
export const WORKSPACE_OWNED_RIGHT_KINDS = [
  "agent",
  "skill",
  "app",
  "workflow",
  "data_store",
  "knowledge_base",
  "guardrail",
  "tool"
] as const;
