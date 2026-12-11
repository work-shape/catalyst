export const GRANT_HOLDER_KINDS = ["user", "service_principal", "role", "group"] as const;
export type GrantHolderKind = (typeof GRANT_HOLDER_KINDS)[number];

export const GRANT_SCOPE_KINDS = ["instance", "workspace", "asset"] as const;
export type GrantScopeKind = (typeof GRANT_SCOPE_KINDS)[number];

/** The verbs of a right on one asset that a screen and an owner-bound asset know: see to remove. */
export const ASSET_RIGHT_VERBS = ["read", "use", "write", "delete"] as const;

/** Where a role's grant lies: the whole instance, one workspace or one asset. */
export const ROLE_GRANT_SCOPE_KINDS = [
  "instance",
  "workspace",
  "asset"
] as const satisfies readonly GrantScopeKind[];
export type RoleGrantScopeKind = (typeof ROLE_GRANT_SCOPE_KINDS)[number];

/** What a release did to an action of a built-in role's default that waits for a decision. */
export const ROLE_PENDING_CHANGES = ["added", "removed"] as const;

/** The decision on a pending action: apply what the release did, or dismiss it. */
export const ROLE_PENDING_DECISIONS = ["apply", "dismiss"] as const;
export type RolePendingDecision = (typeof ROLE_PENDING_DECISIONS)[number];

export const GRANT_EFFECTS = ["allow", "deny"] as const;
export type GrantEffect = (typeof GRANT_EFFECTS)[number];

export const ACCESS_SOURCES = ["role", "legacy_ref", "grant", "membership"] as const;
export type AccessSource = (typeof ACCESS_SOURCES)[number];

/** Why a request for Builder or Publisher can no longer give what it asked. */
export const GRANT_REQUEST_STALE_REASONS = [
  "member_left",
  "member_inactive",
  "already_held"
] as const;
export type GrantRequestStaleReason = (typeof GRANT_REQUEST_STALE_REASONS)[number];

export const PRINCIPAL_HOLDER_KINDS = [
  "user",
  "service_principal"
] as const satisfies readonly GrantHolderKind[];
