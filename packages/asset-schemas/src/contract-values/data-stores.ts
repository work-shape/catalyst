export const DATA_STORE_SCALAR_TYPES = [
  "text",
  "integer",
  "number",
  "boolean",
  "date",
  "timestamp"
] as const;
export type DataStoreScalarType = (typeof DATA_STORE_SCALAR_TYPES)[number];

export const DATA_STORE_LOAD_CONFLICT_MODES = ["fail", "skip", "update"] as const;
export type DataStoreLoadConflictMode = (typeof DATA_STORE_LOAD_CONFLICT_MODES)[number];

export const DATA_STORE_INSERT_CONFLICT_MODES = [
  "fail",
  "skip"
] as const satisfies readonly DataStoreLoadConflictMode[];
export type DataStoreInsertConflictMode = (typeof DATA_STORE_INSERT_CONFLICT_MODES)[number];

export const DATA_STORE_CONDITIONS = [
  "server_databases_open",
  "sessions_open",
  "temp_files_unbounded"
] as const;
export type DataStoreCondition = (typeof DATA_STORE_CONDITIONS)[number];

export const DATA_STORE_STATUSES = ["provisioning", "ready", "retired"] as const;
export type DataStoreStatus = (typeof DATA_STORE_STATUSES)[number];

export const DATA_STORE_MIGRATION_OUTCOMES = ["none", "pending", "applied", "failed"] as const;

export const DATABASE_RELATION_TYPES = [
  "table",
  "view",
  "materialized_view",
  "foreign_table"
] as const;

export const LISTED_DATA_STORE_STATUSES = [
  "provisioning",
  "ready"
] as const satisfies readonly DataStoreStatus[];
