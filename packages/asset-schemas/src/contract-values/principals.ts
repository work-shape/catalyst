export const AUTH_PRINCIPAL_KINDS = ["user", "service"] as const;
export type AuthPrincipalKind = (typeof AUTH_PRINCIPAL_KINDS)[number];

export const ADMINISTERED_USER_STATUSES = ["active", "disabled", "deleting"] as const;
export type AdministeredUserStatus = (typeof ADMINISTERED_USER_STATUSES)[number];

export const SERVICE_PRINCIPAL_STATUSES = ["active", "disabled"] as const;
export type ServicePrincipalStatus = (typeof SERVICE_PRINCIPAL_STATUSES)[number];

export const SERVICE_PRINCIPAL_PERMISSIONS = [
  "config_assets.read",
  "config_assets.release"
] as const;
export type ServicePrincipalPermission = (typeof SERVICE_PRINCIPAL_PERMISSIONS)[number];

export const DELETION_STATES = ["deleting", "deleted"] as const;

export const USER_STATUSES = [
  "active",
  "disabled"
] as const satisfies readonly AdministeredUserStatus[];
export type UserStatus = (typeof USER_STATUSES)[number];
