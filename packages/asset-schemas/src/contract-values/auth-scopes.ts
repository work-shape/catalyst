export const AUTH_SCOPE_WILDCARD = "*" as const;

export const CHAT_SESSION_AUTH_SCOPES = [
  "me:read",
  "me:delete",
  "config:read",
  "conversation:read",
  "conversation:write",
  "run:start",
  "run:observe",
  "run:cancel",
  "run:command"
] as const;

export const FIRST_PARTY_AUTH_SCOPES = [
  AUTH_SCOPE_WILDCARD,
  ...CHAT_SESSION_AUTH_SCOPES,
  "collaboration_workspace:read",
  "collaboration_workspace:manage",
  "me:write",
  "governance:read",
  "governance:write",
  "user_admin:read",
  "user_admin:write",
  // A personal key can check providers without reaching other user administration routes.
  "infrastructure:check",
  "api_access:read",
  "api_access:write",
  "config_assets:read",
  "config_assets:write",
  // Moving the published pointer of an asset. A credential that writes drafts with
  // `config_assets:write` publishes none of them without this one.
  "config_assets:publish",
  "config_assets:release",
  // The rows of a Data Store: reading them, and adding or loading them. The definition of a
  // store and its migrations stay under `config_assets:*`. A scope caps what a key may be
  // used for; whether its holder may do it is decided by the grants.
  "data_store_rows:read",
  "data_store_rows:write",
  // What the use level of a personal key reaches of those rows (CLI-PARITY-4): a read of a
  // store's rows, an insert and a query of a Knowledge Base, and nothing else under
  // `data_store_rows:*`. Only a personal key's call is asked for it, through the operation's
  // `personalKeyScope`; every other credential keeps the scopes above.
  "data_store_rows:use",
  // What the use level of a personal key reaches of Workflows: starting a run by hand, with
  // `workflow.use` alone (CLI-PARITY-4 review). Only a personal key's call is asked for it, through
  // the operation's `personalKeyScope`.
  "workflow_runs:use",
  // What the instance level of a personal key reads of the instance (CLI-PARITY-6a): usage,
  // audit events, background jobs, Operation Runs, Modules and the last infrastructure check,
  // each still asking the right of its own (`usage.view`, `audit.view`, `system.view`). Only
  // a personal key's call is asked for it, through the operation's `personalKeyScope`.
  "instance:inspect",
  // What the account and workspaces level of a personal key reaches (CLI-PARITY-5): the
  // person's name and model preference and the revocation of their own keys, never a new key,
  // a confirmed connect code, the password or the account's deletion; and the Shared
  // Workspaces as the person's role in each allows, never a workspace's usage. Only a personal
  // key's call is asked for them, through the operation's `personalKeyScope`; `me:write` and
  // `collaboration_workspace:*` stay off every key.
  "account:manage",
  "workspaces:manage",
  // What a personal key that names `conversation.start` reaches of conversations (RUN-OUT):
  // creating one, sending to it and starting its runs, following and cancelling them, uploading
  // what the next message takes, and reading back the conversations that key created. Only a
  // personal key's call is asked for it, through the operation's `personalKeyScope`;
  // `conversation:*` and `run:*` stay off every key.
  "conversation_runs:start",
  "module_operations:call"
] as const;

export type ChatSessionAuthScope = (typeof CHAT_SESSION_AUTH_SCOPES)[number];
export type FirstPartyAuthScope = (typeof FIRST_PARTY_AUTH_SCOPES)[number];
export type OperationScope = Exclude<FirstPartyAuthScope, "*">;

export const API_CREDENTIAL_SCOPES = [
  "config_assets:read",
  "config_assets:release"
] as const satisfies readonly FirstPartyAuthScope[];
export type ApiCredentialScope = (typeof API_CREDENTIAL_SCOPES)[number];
