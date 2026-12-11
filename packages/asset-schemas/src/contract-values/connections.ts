/**
 * The immutable machine name. It is part of every operation name of the Connection
 * (`connection.<name>.<operation>`), so it holds no dot.
 */
export const CONNECTION_NAME_PATTERN = /^[a-z][a-z0-9]*([_-][a-z0-9]+)*$/u;
export const CONNECTION_NAME_MAX_LENGTH = 64;

/**
 * How many Connections an agent's `personalConnections` names at most (PCONN-FOLLOW).
 */
export const PERSONAL_CONNECTIONS_MAX = 100;

/**
 * Which of its person's own connected Connections a run of an agent in that person's private
 * chat is offered (PCONN-FOLLOW): `all` (also unset), `none`, or those named.
 */
export type PersonalConnectionsSetting = "all" | "none" | readonly string[];

/** Whether an agent's `personalConnections` lets the person's own Connection of this name in. */
export function personalConnectionLetIn(
  setting: PersonalConnectionsSetting | undefined,
  connection: string
): boolean {
  if (setting === undefined || setting === "all") return true;
  if (setting === "none") return false;
  return setting.includes(connection);
}

/**
 * Who may call an accepted operation. An operation exposed to nobody is callable by nobody.
 * `outside` admits the CLI and the platform MCP server, a caller with an API credential whose
 * results leave the instance; no operation has it unless an admin turns it on.
 */
export const CONNECTION_EXPOSURES = ["agent", "bridge", "workflow", "outside"] as const;
export type ConnectionExposure = (typeof CONNECTION_EXPOSURES)[number];

/**
 * What a setting field of a Connector type's form holds: text, a whole number such as a port,
 * or a list of names such as folders.
 */
export const CONNECTOR_FORM_FIELD_VALUES = ["text", "number", "list"] as const;

/**
 * What a person's own Connection may do in a chat others read (SPC-2): "Erst mir zeigen"
 * (`show_first`, the default) or "Nicht verwenden" (`not_used`).
 */
export const SHARED_CHAT_USES = ["show_first", "not_used"] as const;

/** What the administration's limit on own Connections in shared chats is keyed by (SPC-2). */
export const SHARED_CHAT_LIMIT_KINDS = ["service", "connector_type"] as const;

/** The health of a Connection as its page and its list show it. */
export const CONNECTION_HEALTH_STATES = [
  "unknown",
  "ok",
  "failed",
  "needs_configuration",
  "secret_unreadable"
] as const;
export type ConnectionHealth = (typeof CONNECTION_HEALTH_STATES)[number];

export const CONNECTION_OPERATION_STATUSES = [
  "ready",
  /** Accepted, a discovering type, and no discovery has pinned it yet. */
  "awaiting_discovery",
  /** The catalog's fingerprint differs from the accepted one. */
  "needs_review",
  /** Accepted, and the last discovery did not list it or listed a schema nothing can check. */
  "unknown",
  "disabled"
] as const;
export type ConnectionOperationStatus = (typeof CONNECTION_OPERATION_STATUSES)[number];

export const CONNECTION_SECRET_STATES = ["set", "not_set", "unreadable"] as const;
export type ConnectionSecretState = (typeof CONNECTION_SECRET_STATES)[number];
/**
 * The states of a Connection's test credential (ADR-0031). `stale`: one is stored that no call
 * can use, since the Connection's address or auth scheme changed after it was set.
 */
export const CONNECTION_TEST_CREDENTIAL_STATES = ["not_set", "set", "stale"] as const;
export type ConnectionTestCredentialState = (typeof CONNECTION_TEST_CREDENTIAL_STATES)[number];

export const CONNECTOR_TEST_STATUSES = [
  "ready",
  "unauthorized",
  "network_denied",
  "unavailable",
  /** The server asks for an OAuth sign-in, or the Connection signs in and nobody has. */
  "oauth_required",
  /**
   * A person's own server refuses a request without a credential and describes no sign-in:
   * it takes a token (PMCP).
   */
  "token_required"
] as const;
export type ConnectorTestStatus = (typeof CONNECTOR_TEST_STATUSES)[number];

export const CONNECTION_ORIGINS = ["release", "runtime"] as const;
export type ConnectionOrigin = (typeof CONNECTION_ORIGINS)[number];

export const CONNECTION_NETWORKS = ["public", "private"] as const;
