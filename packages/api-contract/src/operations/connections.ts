import {
  CATALOGUE_PARTS,
  PUBLISHED_DATA_CONSUMER_KINDS,
  CONNECTION_BINDING_STATES,
  GRANT_HOLDER_KINDS,
  CONNECTION_EXPOSURES,
  CONNECTOR_FORM_FIELD_VALUES,
  CONNECTION_CREDENTIAL_MODES,
  CONNECTION_HEALTH_STATES,
  CONNECTION_NAME_MAX_LENGTH,
  CONNECTION_NAME_PATTERN,
  CONNECTION_OAUTH_REGISTRATIONS,
  CONNECTION_OPERATION_STATUSES,
  CONNECTION_OWN_TOKEN_SCHEMES,
  CONNECTION_OWN_TOKEN_STATES,
  CONNECTION_PROVIDER_REVOCATIONS,
  CONNECTION_SECRET_STATES,
  CONNECTION_TEST_CREDENTIAL_STATES,
  CONNECTOR_TEST_STATUSES,
  operationPagingSchema,
  OPERATION_EFFECTS,
  OPERATION_TARGETS,
  OWN_SERVER_SIGN_INS,
  SHARED_CHAT_LIMIT_KINDS,
  SHARED_CHAT_USES
} from "@work-shape/catalyst-asset-schemas";
import { z } from "zod";
import { timestampSchema } from "../shared";
import { defineRegisteredOperation, json, redirect } from "./define-operation";

// What a Connection's page and an agent's editor read beyond the asset itself, and the test
// of a Connection. The asset, with name, settings and accepted operations, is read through
// `assets.get`. Nothing here answers a secret or a handle of one, and no data of the outside
// system but the folder names `connections.source_folders` answers to who may use the Connection.

/** The longest secret a write takes. The Secret Store counts its bytes again. */
const SECRET_VALUE_MAX_CHARS = 16 * 1024;
/** The longest name of a test account (`TEST_CREDENTIAL_ACCOUNT_MAX_CHARS` of the core). */
const TEST_CREDENTIAL_ACCOUNT_MAX_CHARS = 200;

/** How long the description of an operation is at most as these answers carry it. */
export const CONNECTION_OPERATION_DESCRIPTION_MAX_CHARS = 4_000;

const connectionNameSchema = z
  .string()
  .max(CONNECTION_NAME_MAX_LENGTH)
  .regex(CONNECTION_NAME_PATTERN);

const connectionOperationEffectSchema = z.enum(OPERATION_EFFECTS);

export const connectionOperationStatusSchema = z.enum(CONNECTION_OPERATION_STATUSES);

/** What anybody may learn of a Connection's secret: whether there is one, and its version. */
export const connectionSecretStateSchema = z.object({
  state: z.enum(CONNECTION_SECRET_STATES),
  version: z.number().int().optional()
});

export const connectionOperationDetailSchema = z.object({
  paging: operationPagingSchema.optional(),
  name: z.string(),
  /** The name an agent, an App and a Workflow hold: `connection.<name>.<operation>`. */
  toolName: z.string(),
  effect: connectionOperationEffectSchema,
  exposure: z.array(z.enum(CONNECTION_EXPOSURES)),
  enabled: z.boolean(),
  status: connectionOperationStatusSchema,
  /** As the outside system or the release describes it. Untrusted text, shown as text. */
  description: z.string().max(CONNECTION_OPERATION_DESCRIPTION_MAX_CHARS).optional(),
  /**
   * The bounded declaration read from the catalog; untrusted data, never instructions. With
   * `needs_review` it is the newly read one, which no call runs on until it is accepted.
   */
  inputSchema: z.record(z.string(), z.unknown()).optional(),
  /** Only with status `needs_review`: the fingerprint to accept in the Connection's config. */
  discoveredFingerprint: z.string().optional(),
  /**
   * Only with status `unknown`: the stored schema of the operation is over a bound of the
   * platform, named by its code, such as `schema_too_many_patterns`.
   */
  schemaRefusal: z.string().optional()
});

/**
 * A tool the last discovery read that the Connection does not accept. It is callable by
 * nobody until a write of the Connection accepts it, with the fingerprint shown here.
 */
const connectionDiscoveredToolSchema = z.object({
  name: z.string(),
  /** As the outside system describes it. Untrusted text, shown as text. */
  description: z.string().max(CONNECTION_OPERATION_DESCRIPTION_MAX_CHARS).optional(),
  /** What the outside system's hint proposes. The accepted list decides. */
  proposedEffect: connectionOperationEffectSchema,
  fingerprint: z.string()
});

/**
 * The shared sign-in of a Connection that signs in with OAuth, where one was made for its
 * address. It holds no token: those stay in the Secret Store.
 */
const connectionBindingSchema = z.object({
  state: z.enum(CONNECTION_BINDING_STATES),
  /** The account as the provider reports it, where it reports one. */
  account: z.string().optional(),
  /** The scopes the provider granted. */
  scopes: z.array(z.string()),
  connectedAt: timestampSchema,
  /** The id of the person who signed in. */
  connectedBy: z.string().optional(),
  /** The day of the last call that used the sign-in, `YYYY-MM-DD`. */
  lastUsedOn: z.string().optional(),
  accessExpiresAt: timestampSchema.optional(),
  /** Why the sign-in left `connected`, as a reason code. */
  reason: z.string().optional()
});

/** How a Connection that signs in with OAuth is registered at its provider. */
const connectionOAuthSchema = z.object({
  /** `preregistered` where the settings name the client id the provider issued. */
  registration: z.enum(CONNECTION_OAUTH_REGISTRATIONS),
  /**
   * The instance's one redirect URI, which a pre-registered client needs entered at the
   * provider. A client the instance registered by DCR uses its Connection's own address, which
   * nobody enters. Missing while release config sets no `instance.publicUrl`.
   */
  redirectUri: z.string().optional(),
  /** The host of the authorization server a registration was made at. */
  providerHost: z.string().optional(),
  /**
   * Where the Connection names one: the link an administrator of the person's organisation
   * approves the app with, once for everyone there. It holds the public client id, never a
   * secret.
   */
  adminConsentUrl: z.string().url().optional()
});

/**
 * The test credential of a shared Connection (ADR-0031): a draft's calls are made with it
 * instead of the live credential, and never fall back to that. Never its value.
 */
const connectionTestCredentialSchema = z.object({
  /**
   * `stale`: one is stored that no call can use, since the Connection's address or auth scheme
   * changed after it was set. A draft's calls are refused until it is set again or removed.
   */
  state: z.enum(CONNECTION_TEST_CREDENTIAL_STATES),
  version: z.number().int().positive().optional(),
  /** Its own address, where it has one. Without one, the calls go to the Connection's. */
  endpoint: z.string().optional(),
  /** The test account as the person who set it named it. */
  account: z.string().optional(),
  setAt: timestampSchema.optional(),
  /** The id of the person who set it. */
  setBy: z.string().optional(),
  /** The Connection's type takes an address of the test credential's own. */
  takesEndpoint: z.boolean()
});

/**
 * The reader's own token on a personal MCP Connection that sends a bearer token or a header
 * (PMCP-6): whether it is set, refused by the server, or not set, since when and the scheme.
 * Never its value.
 */
const connectionOwnTokenSchema = z.object({
  state: z.enum(CONNECTION_OWN_TOKEN_STATES),
  scheme: z.enum(CONNECTION_OWN_TOKEN_SCHEMES),
  since: timestampSchema.optional(),
  version: z.number().int().positive().optional()
});

export const connectionDetailSchema = z.object({
  name: z.string(),
  health: z.enum(CONNECTION_HEALTH_STATES),
  lastTestedAt: timestampSchema.optional(),
  lastErrorCode: z.string().optional(),
  /**
   * When the instance last wrote the Connection's state: a test, a discovery, a call that
   * failed, or a write that reset it. Absent while nothing was written.
   */
  recordedAt: timestampSchema.optional(),
  secret: connectionSecretStateSchema,
  /** One credential for everyone who may use the Connection. The page says so. */
  sharedCredential: z.boolean(),
  operations: z.array(connectionOperationDetailSchema),
  /** The tools the last discovery read and the Connection does not accept, by name. */
  discovered: z.array(connectionDiscoveredToolSchema),
  /** The agents that carry a tool of this Connection, each one the caller may read. */
  usedBy: z.array(
    z.object({ agentName: z.string(), title: z.string(), toolNames: z.array(z.string()) })
  ),
  /** Published consumers the caller may read or use. No draft content or hidden names. */
  usedByAssets: z
    .array(
      z.object({
        kind: z.enum(PUBLISHED_DATA_CONSUMER_KINDS),
        workspaceId: z.string().optional(),
        name: z.string(),
        title: z.string()
      })
    )
    .optional(),
  /** The published-asset scan reached its bound, so the list may be incomplete. */
  usedByAssetsTruncated: z.boolean().optional(),
  discoveredAt: timestampSchema.optional(),
  /** The shared sign-in, where one was made for the Connection's address. */
  binding: connectionBindingSchema.optional(),
  /** Only for a Connection whose auth scheme is `oauth`. */
  oauth: connectionOAuthSchema.optional(),
  /**
   * The instance's OAuth app of the server the Connection's settings name (OAUTH-APP), where
   * it has one: its client id and version. `inUse` where the Connection signs in with it: the
   * same client id and no client secret of its own. Never the secret.
   */
  oauthApp: z
    .object({ clientId: z.string(), version: z.number().int().positive(), inUse: z.boolean() })
    .optional(),
  /** Only for a shared Connection that takes a test credential, or where one is stored. */
  testCredential: connectionTestCredentialSchema.optional(),
  /** Only for a personal MCP Connection that takes each person's own token: the reader's. */
  ownToken: connectionOwnTokenSchema.optional(),
  /**
   * Only for a shared Connection whose type bounds its operations by folders a person can
   * choose by name: the setting that holds `{ folders, exclude? }` and its bounds.
   */
  folderAccess: z
    .object({
      setting: z.string(),
      maxFolders: z.number().int().positive(),
      maxExcludes: z.number().int().nonnegative(),
      wholeMember: z.string().optional()
    })
    .optional()
});

/**
 * The start of a shared sign-in. `authorizationUrl` is opened in the person's browser; it is
 * kept nowhere. `providerHost` is the host the browser goes to and `scopes` what is asked for.
 */
export const connectionOAuthStartSchema = z.object({
  /** The sign-in, for `connections.oauth_sign_in`. It proves nothing and opens nothing. */
  signInId: z.string(),
  authorizationUrl: z.string().url(),
  providerHost: z.string(),
  scopes: z.array(z.string()),
  expiresAt: timestampSchema,
  /**
   * Where the Connection names one: the link an administrator approves the app with, shown
   * once the provider answers that the organisation's approval is missing.
   */
  adminConsentUrl: z.string().url().optional()
});

/**
 * Whether a sign-in the caller started still waits for its callback. `ended` once a browser
 * came back with it, whatever the outcome, once it expired, and for a sign-in of someone else:
 * a sign-in that ended without connecting cannot be completed any more.
 */
export const connectionOAuthSignInSchema = z.object({
  state: z.enum(["waiting", "ended"])
});

/**
 * What Disconnect answers: the sign-in ended on the instance, and what the provider said to
 * the revocation of its grant.
 */
export const connectionDisconnectSchema = z.object({
  state: z.literal("revoked"),
  providerRevocation: z.enum(CONNECTION_PROVIDER_REVOCATIONS)
});

/**
 * What a provider sends the browser back with. Every field is the provider's and untrusted;
 * the call keeps none of them.
 */
const connectionOAuthCallbackQuerySchema = z.object({
  state: z.string().max(512).optional(),
  code: z.string().max(4096).optional(),
  error: z.string().max(256).optional(),
  error_description: z.string().max(2048).optional(),
  error_uri: z.string().max(2048).optional(),
  iss: z.string().max(2048).optional()
});

export const connectionTestResultSchema = z.object({
  status: z.enum(CONNECTOR_TEST_STATUSES),
  testedAt: timestampSchema
});

/** A try of one operation of a Connection: the operation's input. */
export const connectionTryCallRequestSchema = z.object({
  input: z.record(z.string(), z.unknown()).default({})
});

/**
 * What a try answers: where the call went, and what the operation answered. `test`: the
 * Connection's test credential. `live`: a read with the Connection's own credential, where no
 * test credential is set. `dry_run`: a change without a test credential, simulated, so that
 * nothing changed and `output` is what the simulation answered, or null.
 */
export const connectionTryCallResultSchema = z.object({
  target: z.enum(OPERATION_TARGETS),
  output: z.unknown()
});

/** One folder of a document source, as a person chooses a Knowledge Base's folders. */
const sourceFolderSchema = z.object({
  id: z.string().min(1).max(500),
  name: z.string().min(1).max(1_000)
});

/** Which folder's folders a person asks for: the top where `parent` is left out. */
export const connectionSourceFoldersQuerySchema = z.object({
  parent: z.string().min(1).max(500).optional(),
  pageToken: z.string().min(1).max(4_000).optional()
});

/**
 * The folders inside one folder of a Connection a Knowledge Base can sync from: the only answer
 * here that holds data of the outside system, its folder names, for who may use the Connection.
 */
export const connectionSourceFoldersSchema = z.object({
  /** The folder listed, with its path from the top; `/` for the top. */
  folder: sourceFolderSchema.extend({ path: z.string().min(1).max(4_000) }),
  folders: z.array(sourceFolderSchema),
  nextPageToken: z.string().min(1).max(4_000).optional()
});

export const connectionToolSchema = z.object({
  toolName: z.string(),
  operation: z.string(),
  description: z.string().max(CONNECTION_OPERATION_DESCRIPTION_MAX_CHARS).optional(),
  effect: connectionOperationEffectSchema
});

/** The tools an agent may carry: agent-exposed, enabled and ready, by Connection. */
export const connectionToolsSchema = z.object({
  connections: z.array(
    z.object({
      name: z.string(),
      title: z.string(),
      /** The system behind the Connection, where it names one. It only picks an icon. */
      service: z.string().optional(),
      /** The Connector type. The interface shows the icon of its category without a `service`. */
      connectorType: z.string().optional(),
      /** Each person uses their own account: its tools run only in that person's private chats. */
      personal: z.literal(true).optional(),
      tools: z.array(connectionToolSchema)
    })
  )
});

/** A text in the reader's language: one for every language, or one per language. */
const localizedTextSchema = z.union([
  z.string(),
  z.strictObject({ en: z.string().optional(), de: z.string().optional() })
]);

/**
 * The Connector types the New connection dialog offers beside an MCP server and a REST API,
 * each with its card and its form. A field fills a setting by its dotted path, or the secret.
 * `documentSource` says that a Knowledge Base can sync documents through such a Connection.
 */
export const connectorTypeOffersSchema = z.object({
  types: z.array(
    z.object({
      type: z.string(),
      title: localizedTextSchema,
      description: localizedTextSchema,
      service: z.string().optional(),
      documentSource: z.boolean(),
      authScheme: z.string(),
      settings: z.record(z.string(), z.unknown()),
      fields: z.array(
        z.object({
          label: localizedTextSchema,
          help: localizedTextSchema.optional(),
          optional: z.boolean(),
          setting: z.string().optional(),
          secret: z.boolean(),
          /** What a setting holds: a whole number or a list of names. Text where left out. */
          value: z.enum(CONNECTOR_FORM_FIELD_VALUES).optional(),
          /** What the field starts with. Never for the secret. */
          default: z.string().optional(),
          /** The field folds away under "Technical details". */
          advanced: z.literal(true).optional()
        })
      ),
      /** Whose account everyone reads, before the secret and where the setup asks who may use it. */
      sharedAccountNote: localizedTextSchema.optional(),
      /** The type's own operations, approved after Verbinden. Empty for a type without a catalog. */
      operations: z.array(
        z.object({
          name: z.string(),
          description: z.string(),
          effect: connectionOperationEffectSchema
        })
      ),
      /** Where an approved operation may be used: only by agents for a type whose results are private. */
      exposures: z.array(z.enum(CONNECTION_EXPOSURES))
    })
  ),
  /**
   * The catalogue's entries (CAT-1): one card each in "Dienste". `offered` is false for one
   * the operator has not named, which is shown greyed and cannot be installed. A part lists the
   * operations it proposes; none of them is enabled before the admin confirms the review step.
   */
  entries: z
    .array(
      z.object({
        id: z.string(),
        version: z.number().int(),
        service: z.string(),
        title: localizedTextSchema,
        description: localizedTextSchema,
        /**
         * One of the catalogue's categories. A string, so a client keeps reading the answer of
         * a server that knows a newer one, and files what it does not know under `other`.
         */
        category: z.string(),
        examplePrompts: z.array(localizedTextSchema),
        mark: z.object({ color: z.string().optional(), logo: z.string().optional() }),
        offered: z.boolean(),
        parts: z.array(
          z.object({
            part: z.enum(CATALOGUE_PARTS),
            connectorType: z.string(),
            name: z.string(),
            title: localizedTextSchema.optional(),
            description: localizedTextSchema,
            authScheme: z.string(),
            credentialModes: z.array(z.enum(CONNECTION_CREDENTIAL_MODES)).optional(),
            defaultCredentialMode: z.enum(CONNECTION_CREDENTIAL_MODES).optional(),
            groups: z
              .array(
                z.object({
                  id: z.string(),
                  title: localizedTextSchema,
                  scopes: z.array(z.string())
                })
              )
              .optional(),
            settings: z.record(z.string(), z.unknown()),
            fields: z.array(
              z.object({
                label: localizedTextSchema,
                help: localizedTextSchema.optional(),
                optional: z.boolean(),
                setting: z.string().optional(),
                secret: z.boolean(),
                default: z.string().optional()
              })
            ),
            prerequisites: z.array(
              z.object({ text: localizedTextSchema, value: z.string().optional() })
            ),
            hosts: z.array(z.string()),
            /**
             * For an OAuth part: the instance's one redirect URI, to register at the provider.
             * Missing while release config sets no public address.
             */
            redirectUri: z.string().optional(),
            /**
             * The operator's managed OAuth client this instance has for the part, by id
             * (MS-APP-1): the install asks for no field, and the admin may still use their own
             * app registration with `fields`. Never the client's secret or where it is kept.
             */
            managedClient: z.string().optional(),
            /**
             * Where the part signs in at a server its settings name on a client of its own: the
             * instance's OAuth app of that server (OAUTH-APP), with its client id where one is
             * set. With one, the install asks for neither client id nor secret. Without, `mayEnter`
             * says the reader may set it (`connection.write` on the whole instance): the install
             * then stores what is typed as the app. Never the secret.
             */
            oauthApp: z
              .object({ clientId: z.string().optional(), mayEnter: z.boolean() })
              .optional(),
            operations: z.array(
              z.object({
                name: z.string(),
                group: z.string().optional(),
                title: z.string().optional(),
                description: z.string().optional(),
                effect: z.enum(OPERATION_EFFECTS),
                recommended: z.boolean(),
                declaration: z.record(z.string(), z.unknown()).optional()
              })
            ),
            sharedAccountNote: localizedTextSchema,
            documentSource: z.boolean()
          })
        )
      })
    )
    .default([])
});

export type ConnectorTypeOffers = z.infer<typeof connectorTypeOffersSchema>;

/**
 * A secret entered once. It is never answered, logged or kept with the run of its call.
 * `expectedVersion` is the version the writer saw, `null` where none was set: a write over a
 * version somebody else set meanwhile is refused. `expectedRevision` is the revision of the
 * Connection the writer read: a secret is entered for the addresses that revision names, so a
 * Connection changed since is refused with `connection_changed` and stores nothing.
 */
const connectionSecretWriteSchema = z.object({
  value: z.string().min(1).max(SECRET_VALUE_MAX_CHARS),
  expectedVersion: z.number().int().positive().nullable(),
  expectedRevision: z.number().int().positive()
});

/**
 * The instance's OAuth app (OAUTH-APP) of the server and client id a Connection names. With
 * `value` the client secret is set or replaced; without, the Connection's own is adopted.
 * `expectedVersion` is the app's version the writer saw, `null` for none; `expectedRevision`
 * the Connection's, as for a secret.
 */
const connectionOAuthAppWriteSchema = z.object({
  value: z.string().min(1).max(SECRET_VALUE_MAX_CHARS).optional(),
  expectedVersion: z.number().int().positive().nullable(),
  expectedRevision: z.number().int().positive()
});
/** The app as written: never its secret. `moved` names the Connections whose copy went. */
const connectionOAuthAppStateSchema = z.object({
  service: z.string().optional(),
  clientId: z.string(),
  version: z.number().int().positive(),
  moved: z.array(z.string())
});
export type ConnectionOAuthAppState = z.infer<typeof connectionOAuthAppStateSchema>;

/**
 * A test credential entered once, as `connectionSecretWriteSchema` enters a secret. `endpoint`
 * is its own address, which must be on the egress list; left out, its calls go to the
 * Connection's. `expectedVersion` is the test credential's version the writer saw.
 */
const connectionTestCredentialWriteSchema = connectionSecretWriteSchema.extend({
  endpoint: z.string().url().max(2_048).optional(),
  account: z.string().trim().min(1).max(TEST_CREDENTIAL_ACCOUNT_MAX_CHARS).optional()
});

/**
 * A person's own token for a personal MCP Connection (PMCP-6), entered once. `expectedVersion`
 * is the version of their token they saw, `null` where they had none.
 */
const connectionOwnSecretWriteSchema = z.object({
  value: z.string().min(1).max(SECRET_VALUE_MAX_CHARS),
  expectedVersion: z.number().int().positive().nullable()
});
const connectionOwnSecretSetSchema = z.object({
  state: z.literal("set"),
  version: z.number().int().positive()
});

const connectionInMyChatsWriteSchema = z.object({ inMyChats: z.boolean() });
const connectionInMyChatsSchema = z.object({ name: z.string(), inMyChats: z.boolean() });

const connectionInSharedChatsWriteSchema = z.object({ inSharedChats: z.enum(SHARED_CHAT_USES) });
const connectionInSharedChatsSchema = z.object({
  name: z.string(),
  inSharedChats: z.enum(SHARED_CHAT_USES)
});

/**
 * One limit the administration sets on people's own Connections in chats others read (SPC-2):
 * by catalogue entry (`service`) or connector type. `use` left out has none: an entry's type
 * then holds, and with neither "show first".
 */
const sharedChatLimitSchema = z.object({
  kind: z.enum(SHARED_CHAT_LIMIT_KINDS),
  key: z.string(),
  /** The entry's name, or the type's form title where it has one. */
  title: localizedTextSchema.optional(),
  mark: z.object({ color: z.string().optional(), logo: z.string().optional() }).optional(),
  /** Of an entry: the connector type its Connections are of, whose limit holds without its own. */
  connectorType: z.string().optional(),
  use: z.enum(SHARED_CHAT_USES).optional()
});
export const sharedChatLimitsSchema = z.object({ limits: z.array(sharedChatLimitSchema) });
const sharedChatLimitWriteSchema = z.object({
  kind: z.enum(SHARED_CHAT_LIMIT_KINDS),
  key: z.string().trim().min(1).max(200),
  /** `null` removes the limit. */
  use: z.enum(SHARED_CHAT_USES).nullable()
});
const sharedChatLimitSetSchema = z.object({
  kind: z.enum(SHARED_CHAT_LIMIT_KINDS),
  key: z.string(),
  use: z.enum(SHARED_CHAT_USES).nullable()
});

const connectionTestCredentialSetSchema = z.object({
  state: z.literal("set"),
  version: z.number().int().positive()
});

const connectionTestCredentialRemovedSchema = z.object({ state: z.literal("not_set") });

const connectionDiscoveryRequestSchema = z.object({ status: z.literal("queued") });

const personContextSubjectSchema = z.object({
  subjectKind: z.enum(GRANT_HOLDER_KINDS).extract(["user", "service_principal"]),
  subjectId: z.string().min(1).max(256)
});
export const connectionPersonContextSchema = personContextSubjectSchema.extend({
  value: z.string().optional(),
  rowVersion: z.number().int().positive().nullable()
});
export type ConnectionPersonContext = z.infer<typeof connectionPersonContextSchema>;

/** What a right on a Connection lets its holder do, in the order of its levels. */
export const CONNECTION_ACCESS_VERBS = ["read", "use", "write", "delete", "approve"] as const;
const connectionAccessVerbsSchema = z.array(z.enum(CONNECTION_ACCESS_VERBS));

/**
 * Who may use one Connection (CONN-WHO-1): the roles that hold a right on it, then each person,
 * group and service principal that holds one by a row of its own, each with what it may do. A
 * role's people hold their rights through the role and are not listed again. Every caller who
 * reads the Connection gets the built-in roles. Custom roles, people and groups come only to a
 * caller who manages users (`users.manage` with the `user_admin:read` scope), and service
 * principals only to one who also sees service principals. Whom the caller may not see is
 * neither named nor counted.
 */
export const connectionAccessSchema = z.object({
  /** The built-in roles first, from `superadmin` down, then, where shown, custom roles by name. */
  roles: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      builtIn: z.boolean(),
      verbs: connectionAccessVerbsSchema
    })
  ),
  holders: z.array(
    z.object({
      // A role is listed with the roles above.
      kind: z.enum(GRANT_HOLDER_KINDS).exclude(["role"]),
      id: z.string(),
      /** What people read: a person's or an account's label; a group by its id. */
      title: z.string(),
      /** A service principal that is switched off: it keeps its rights and can use none. */
      disabled: z.boolean().optional(),
      verbs: connectionAccessVerbsSchema
    })
  ),
  /**
   * Whether the caller is shown custom roles, people and groups. False for a caller who manages
   * no users: `roles` then holds the built-in roles only and `holders` is empty, whoever holds a
   * right.
   */
  holdersShown: z.boolean()
});

export type ConnectionAccess = z.infer<typeof connectionAccessSchema>;
export type ConnectionDetail = z.infer<typeof connectionDetailSchema>;
export type ConnectionSecretState = z.infer<typeof connectionSecretStateSchema>;
export type ConnectionDiscoveredTool = z.infer<typeof connectionDiscoveredToolSchema>;
export type ConnectionOperationDetail = z.infer<typeof connectionOperationDetailSchema>;
export type ConnectionTestResult = z.infer<typeof connectionTestResultSchema>;
export type ConnectionTools = z.infer<typeof connectionToolsSchema>;
export type ConnectionOAuthStart = z.infer<typeof connectionOAuthStartSchema>;

/** The one field these operations take: the Connection's name, from the path. */
export const connectionNameParamsSchema = z.object({ name: connectionNameSchema });

// Each is an operation of the registry. None names its right in `requires`: the right is the
// Connection's own (`connection.read`, `connection.write`) and is decided on the Connection
// the call names, where a grant on the instance or on the asset can answer it.
const personalConnectionStateSchema = z.object({
  state: z.enum(["not_connected", ...CONNECTION_BINDING_STATES]),
  account: z.string().optional(),
  connectedAt: timestampSchema.optional(),
  lastUsedOn: z.string().optional(),
  reason: z.string().optional()
});
export const personalConnectionsSchema = z.object({
  connections: z.array(
    personalConnectionStateSchema.extend({
      name: z.string(),
      title: z.string(),
      service: z.string().optional(),
      /** The Connector type, so a conversation can name what a call of it did in words. */
      connectorType: z.string().optional(),
      /**
       * The tools of it an agent may call, each by the name a call carries and whether it reads
       * or changes. A conversation says with them what a call of the person's own account did,
       * as it does for an agent's Connections. Left out, as an earlier server answers: none.
       */
      tools: z
        .array(z.object({ toolName: z.string(), effect: connectionOperationEffectSchema }))
        .optional(),
      catalogue: z
        .object({ entry: z.string(), part: z.enum(CATALOGUE_PARTS), version: z.number().int() })
        .optional(),
      /**
       * Of a Connection installed from a catalogue entry: the service's name and its mark, so
       * the person sees whose system they connect without the right to read the catalogue.
       */
      serviceTitle: localizedTextSchema.optional(),
      mark: z.object({ color: z.string().optional(), logo: z.string().optional() }).optional(),
      /**
       * The agents that carry one of the Connection's tools, by the name people read, as far
       * as the caller may read them. Absent on a person's own server, whose tools every agent
       * that allows own servers is offered.
       */
      usedBy: z.array(z.string()).optional(),
      /**
       * The caller's own switch "Use in my chats" (PCONN-FOLLOW), on unless they turned it off.
       * Off, the Connection's tools are withheld from every run of the caller's chats, also
       * where an agent lists them; the sign-in stays. Kept across a disconnect and a reconnect.
       */
      inMyChats: z.boolean(),
      /**
       * The caller's own choice "In geteilten Chats" (SPC-2): `show_first`, the default, or
       * `not_used`. Kept across a disconnect and a reconnect. Left out, as an earlier server
       * answers: `show_first`.
       */
      inSharedChats: z.enum(SHARED_CHAT_USES).optional(),
      /**
       * The administration keeps the Connection out of chats others read: the caller's choice
       * is locked to "not used" until it lifts the limit.
       */
      sharedChatsLocked: z.literal(true).optional(),
      /**
       * Only on an MCP server the caller added for themselves (PMCP), which is listed to its
       * owner alone, also while it is switched off: its host, whether it is on, and how many
       * tools its owner accepted.
       */
      ownServer: z
        .object({
          host: z.string(),
          enabled: z.boolean(),
          tools: z.number().int().nonnegative(),
          /** It is the caller's own mailbox (MBX-P), which takes a password and has no tools to read. */
          mailbox: z.literal(true).optional(),
          /** The id of the named mail server the mailbox is on, where it is on one. */
          server: z.string().optional()
        })
        .optional(),
      /**
       * Where each person pastes their own token instead of signing in (PMCP-6): the version
       * of the caller's token, for replacing it. Its state is the row's `state`.
       */
      token: z.object({ version: z.number().int().positive().optional() }).optional()
    })
  ),
  /**
   * Whether the caller may add an MCP server for themselves: the operator's switch is on, they
   * hold `connection.add_own`, and they are signed in to the instance in a first-party session.
   */
  ownServers: z
    .object({
      mayAdd: z.boolean(),
      /**
       * The catalogue entries a person adds as their own server (PMCP-CAT), listed while they may
       * add one: a tile each on the add screen. No credential. `oauth` only where the person
       * signs in with the operator's managed client: its id and the scopes the entry fixes, as
       * the Connection's settings take them.
       */
      entries: z
        .array(
          z.object({
            id: z.string(),
            version: z.number().int(),
            service: z.string(),
            title: localizedTextSchema,
            description: localizedTextSchema,
            /**
             * Where the add screen files the tile: one of the catalogue's categories, as a
             * string for the same reason as on `entries` of the Connector types. Left out, as
             * an earlier server answers: other.
             */
            category: z.string().optional(),
            mark: z.object({ color: z.string().optional(), logo: z.string().optional() }),
            url: z.string(),
            signIn: z.enum(OWN_SERVER_SIGN_INS),
            token: z
              .object({
                help: localizedTextSchema,
                link: z.string().optional(),
                header: z.string().optional()
              })
              .optional(),
            oauth: z
              .object({
                managedClient: z.string(),
                scopes: z.array(z.string()).optional(),
                issuer: z.string().optional(),
                endpointHosts: z.array(z.string()).optional()
              })
              .optional(),
            tools: z.array(z.object({ name: z.string(), effect: connectionOperationEffectSchema }))
          })
        )
        .optional()
    })
    .optional(),
  /**
   * Whether the caller may add their own mailbox over IMAP (MBX-P): as `ownServers.mayAdd`, and
   * the operator named a mail server one may be on, under
   * `modules.connections.ownMailboxes.hosts` or as a `public` `imaps` entry of `egress.allow`.
   */
  ownMailboxes: z
    .object({
      mayAdd: z.boolean(),
      /**
       * The mail servers the operator set mailboxes up for, listed while the caller may add
       * one: on each the caller types only user name and password. `username` is what the user
       * name starts as: the caller's e-mail address where its domain is `usernameHint`, or
       * always where the server names none.
       */
      servers: z
        .array(
          z.object({
            id: z.string(),
            label: z.string(),
            host: z.string(),
            port: z.number().int().positive(),
            usernameHint: z.string().optional(),
            username: z.string().optional()
          })
        )
        .optional(),
      /**
       * A mailbox on a server the caller types is offered too, beside the named ones: only to
       * a caller who holds `connection.write` on the instance.
       */
      otherServers: z.boolean().optional(),
      /**
       * The operations of a mailbox, listed while the caller may add one: the add dialog's
       * approval list, each with what it does and whether it reads or changes.
       */
      operations: z
        .array(
          z.object({
            name: z.string(),
            description: z.string(),
            effect: connectionOperationEffectSchema
          })
        )
        .optional()
    })
    .optional()
});
export const connectionPeopleSchema = z.object({
  people: z.array(
    personalConnectionStateSchema.extend({
      userId: z.string(),
      /**
       * The person's name as the instance's list of users shows it, so who may change the
       * Connection sees who connected without the right to list users. Absent for a person the
       * instance no longer knows.
       */
      displayLabel: z.string().optional()
    })
  )
});
export type PersonalConnections = z.infer<typeof personalConnectionsSchema>;
export type SharedChatLimits = z.infer<typeof sharedChatLimitsSchema>;
export type ConnectionPeople = z.infer<typeof connectionPeopleSchema>;

export const connectionOperations = {
  "connections.mine": defineRegisteredOperation({
    id: "connections.mine",
    method: "GET",
    path: "/api/v1/me/connections",
    summary: "List usable personal Connections with only the caller's binding",
    tag: "Connections",
    auth: "user",
    // The caller's own sign-in states, as the other reads of `/me`.
    scope: "me:read",
    requires: [],
    effect: "reading",
    response: json(personalConnectionsSchema),
    errors: [],
    rateClass: "read"
  }),
  "connections.people": defineRegisteredOperation({
    id: "connections.people",
    method: "GET",
    path: "/api/v1/connections/:name/people",
    summary: "List personal sign-ins; requires Connection write access",
    tag: "Connections",
    auth: "user",
    scope: "config_assets:write",
    requires: [],
    effect: "reading",
    response: json(connectionPeopleSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "read"
  }),
  "connections.revoke_person": defineRegisteredOperation({
    id: "connections.revoke_person",
    method: "DELETE",
    path: "/api/v1/connections/:name/people/:userId",
    summary: "Revoke a personal sign-in locally without contacting the provider",
    tag: "Connections",
    auth: "user",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    response: json(z.object({ state: z.literal("revoked") })),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.person_context": defineRegisteredOperation({
    id: "connections.person_context",
    method: "GET",
    path: "/api/v1/connections/:name/person-context",
    summary:
      "Read one person's or service principal's context mapping; requires Connection write access",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "reading",
    query: personContextSubjectSchema,
    response: json(connectionPersonContextSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "read"
  }),
  "connections.set_person_context": defineRegisteredOperation({
    id: "connections.set_person_context",
    method: "PUT",
    path: "/api/v1/connections/:name/person-context",
    summary:
      "Map a person or service principal to the outside context value, or clear their mapping",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    // Context values are admin data, excluded from Operation Run inputs and outputs.
    secret: true,
    body: personContextSubjectSchema.extend({
      value: z
        .string()
        .min(1)
        .max(1024)
        .regex(/^[\x20-\x7e]+$/u)
        .refine((value) => value.trim().length > 0, "must contain non-space text")
        .nullable(),
      expectedRowVersion: z.number().int().positive().nullable()
    }),
    response: json(connectionPersonContextSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.get": defineRegisteredOperation({
    id: "connections.get",
    method: "GET",
    path: "/api/v1/connections/:name",
    summary: "Read the health, the secret state, the operations and the users of one Connection",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:read",
    requires: [],
    effect: "reading",
    response: json(connectionDetailSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "connections.access": defineRegisteredOperation({
    id: "connections.access",
    method: "GET",
    path: "/api/v1/connections/:name/access",
    summary:
      "Read who may use one Connection: the roles with a right on it, then each holder with what it may do",
    tag: "Connections",
    auth: "user",
    scope: "config_assets:read",
    requires: [],
    effect: "reading",
    response: json(connectionAccessSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "connections.test": defineRegisteredOperation({
    id: "connections.test",
    method: "POST",
    path: "/api/v1/connections/:name/test",
    summary: "Check that one Connection reaches its system and is let in",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    response: json(connectionTestResultSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  // A code tool's handler run locally from the CLI (TOOL-2d) calls the Connection operations its
  // tool declares as a draft would: with the test credential where one is set, and a change
  // without one is simulated. The call runs as the operation `connection.<name>.<operation>`,
  // with its right, exposure, key scope, policy and audit; this route only names it.
  "connections.try_call": defineRegisteredOperation({
    id: "connections.try_call",
    method: "POST",
    path: "/api/v1/connections/:name/operations/:operation/tries",
    summary:
      "Try one operation of a Connection as a draft calls it: with the test credential where one is set, a read otherwise live and a change otherwise simulated",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    body: connectionTryCallRequestSchema,
    response: json(connectionTryCallResultSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT", "VALIDATION_FAILED", "TIMEOUT"],
    rateClass: "write"
  }),
  "connections.set_secret": defineRegisteredOperation({
    id: "connections.set_secret",
    method: "PUT",
    path: "/api/v1/connections/:name/secret",
    summary:
      "Enter the secret of one Connection made on the instance, or replace it. The value is never answered",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    // The call carries a secret. The run keeps no answer and the call never waits.
    secret: true,
    body: connectionSecretWriteSchema,
    response: json(connectionSecretStateSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.set_oauth_app": defineRegisteredOperation({
    id: "connections.set_oauth_app",
    method: "PUT",
    path: "/api/v1/connections/:name/oauth-app",
    summary:
      "Set or replace the instance's OAuth app of the server and client id one Connection names, with a secret entered or that Connection's own; copies of it are removed. The value is never answered",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    // The call carries a secret. The run keeps no answer and the call never waits.
    secret: true,
    body: connectionOAuthAppWriteSchema,
    response: json(connectionOAuthAppStateSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT", "VALIDATION_FAILED"],
    rateClass: "write"
  }),
  "connections.set_test_credential": defineRegisteredOperation({
    id: "connections.set_test_credential",
    method: "PUT",
    path: "/api/v1/connections/:name/test-credential",
    summary:
      "Set or rotate the test credential of one shared Connection: a draft's calls use it instead of the live credential. The value is never answered",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    // The call carries a secret. The run keeps no answer and the call never waits.
    secret: true,
    body: connectionTestCredentialWriteSchema,
    response: json(connectionTestCredentialSetSchema),
    errors: ["NOT_FOUND", "CONFLICT", "VALIDATION_FAILED"],
    rateClass: "write"
  }),
  "connections.set_own_secret": defineRegisteredOperation({
    id: "connections.set_own_secret",
    method: "PUT",
    path: "/api/v1/connections/:name/own-secret",
    summary:
      "Set or replace the caller's own token for a personal MCP Connection that takes one. The value is never answered",
    tag: "Connections",
    // A person in their first-party session alone (refused in the route for anything else).
    auth: "user",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    // The call carries a secret. The run keeps no answer and the call never waits.
    secret: true,
    body: connectionOwnSecretWriteSchema,
    response: json(connectionOwnSecretSetSchema),
    errors: ["NOT_FOUND", "CONFLICT", "VALIDATION_FAILED"],
    rateClass: "write"
  }),
  "connections.set_in_my_chats": defineRegisteredOperation({
    id: "connections.set_in_my_chats",
    method: "PUT",
    path: "/api/v1/me/connections/:name/in-my-chats",
    summary:
      "Switch one of the caller's personal Connections, or own MCP servers, on or off for every agent in their own chats",
    tag: "Connections",
    // A person in their first-party session alone (refused in the route for anything else).
    auth: "user",
    scope: "me:write",
    requires: [],
    effect: "changing",
    body: connectionInMyChatsWriteSchema,
    response: json(connectionInMyChatsSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.set_in_shared_chats": defineRegisteredOperation({
    id: "connections.set_in_shared_chats",
    method: "PUT",
    path: "/api/v1/me/connections/:name/in-shared-chats",
    summary:
      "Set whether one of the caller's own Connections is shown first or not used in chats others read",
    tag: "Connections",
    // A person in their first-party session alone (refused in the route for anything else).
    auth: "user",
    scope: "me:write",
    requires: [],
    effect: "changing",
    body: connectionInSharedChatsWriteSchema,
    response: json(connectionInSharedChatsSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.shared_chat_limits": defineRegisteredOperation({
    id: "connections.shared_chat_limits",
    method: "GET",
    path: "/api/v1/connection-shared-chat-limits",
    summary:
      "List the administration's limits on people's own Connections in chats others read; requires Connection write access at instance scope",
    tag: "Connections",
    auth: "user",
    scope: "config_assets:write",
    requires: [],
    effect: "reading",
    response: json(sharedChatLimitsSchema),
    errors: ["FORBIDDEN"],
    rateClass: "read"
  }),
  "connections.set_shared_chat_limit": defineRegisteredOperation({
    id: "connections.set_shared_chat_limit",
    method: "PUT",
    path: "/api/v1/connection-shared-chat-limits",
    summary:
      "Set or remove the limit on people's own Connections of a catalogue entry or connector type in chats others read",
    tag: "Connections",
    auth: "user",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    body: sharedChatLimitWriteSchema,
    response: json(sharedChatLimitSetSchema),
    errors: ["FORBIDDEN", "VALIDATION_FAILED"],
    rateClass: "write"
  }),
  "connections.remove_test_credential": defineRegisteredOperation({
    id: "connections.remove_test_credential",
    method: "DELETE",
    path: "/api/v1/connections/:name/test-credential",
    summary:
      "Remove the test credential of one Connection. A draft's changing calls are simulated again",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    response: json(connectionTestCredentialRemovedSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.discover": defineRegisteredOperation({
    id: "connections.discover",
    method: "POST",
    path: "/api/v1/connections/:name/discover",
    summary: "Read again which tools the system behind one Connection offers",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    response: json(connectionDiscoveryRequestSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.oauth_start": defineRegisteredOperation({
    id: "connections.oauth_start",
    method: "POST",
    path: "/api/v1/connections/:name/oauth/start",
    summary:
      "Start the OAuth sign-in of one Connection. The answer is the address to open in the person's browser",
    tag: "Connections",
    // A person: the callback must prove that the person who started signs in.
    auth: "user",
    // A key never starts a personal sign-in (refused in the route); a shared one stays a
    // change of the Connection's config, so a key needs `config_assets:write` for it.
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    // The address holds the sign-in's state. The run keeps no answer.
    secret: true,
    response: json(connectionOAuthStartSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.oauth_sign_in": defineRegisteredOperation({
    id: "connections.oauth_sign_in",
    method: "GET",
    path: "/api/v1/connections/:name/oauth/sign-ins/:signInId",
    summary:
      "Read whether an OAuth sign-in the caller started still waits for the browser to come back",
    tag: "Connections",
    auth: "user",
    scope: "config_assets:read",
    requires: [],
    effect: "reading",
    response: json(connectionOAuthSignInSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  // One callback for the instance: an OAuth app is registered with it once and serves every
  // Connection that uses it. The state's setup session names the Connection.
  "connections.oauth_complete": defineRegisteredOperation({
    id: "connections.oauth_complete",
    method: "GET",
    path: "/api/v1/connections/oauth/callback",
    summary:
      "Where the provider sends the browser back after a sign-in. Answers a redirect to the instance's page, never the code or a token",
    tag: "Connections",
    auth: "user",
    // No scope: who may complete is decided by the state and the person's first-party session,
    // and a token without a browser session is refused there with its own reason.
    scope: null,
    requires: [],
    effect: "changing",
    // The query holds a code and a state. The run keeps neither, and no answer.
    secret: true,
    query: connectionOAuthCallbackQuerySchema,
    response: redirect(),
    errors: ["CONFLICT"],
    rateClass: "write"
  }),
  // A Connection's own callback: a client registered by DCR keeps it, so a code sent back for
  // one Connection is never taken for another's sign-in. Sign-ins started before the
  // instance-wide address come back here too.
  "connections.oauth_complete_connection": defineRegisteredOperation({
    id: "connections.oauth_complete_connection",
    method: "GET",
    path: "/api/v1/connections/:name/oauth/callback",
    summary:
      "Where the provider sends the browser back after a sign-in of a client registered by DCR, or of one started before the instance-wide address. Answers a redirect to the instance's page, never the code or a token",
    tag: "Connections",
    auth: "user",
    // No scope: who may complete is decided by the state and the person's first-party session,
    // and a token without a browser session is refused there with its own reason.
    scope: null,
    requires: [],
    effect: "changing",
    // The query holds a code and a state. The run keeps neither, and no answer.
    secret: true,
    query: connectionOAuthCallbackQuerySchema,
    response: redirect(),
    errors: ["CONFLICT"],
    rateClass: "write"
  }),
  "connections.disconnect": defineRegisteredOperation({
    id: "connections.disconnect",
    method: "POST",
    path: "/api/v1/connections/:name/disconnect",
    summary:
      "End the OAuth sign-in of one Connection. Its tokens are deleted, then the provider is asked to revoke the grant",
    tag: "Connections",
    auth: "principal",
    // A key never ends a personal sign-in (refused in the route).
    scope: "config_assets:write",
    requires: [],
    effect: "changing",
    response: json(connectionDisconnectSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "connections.source_folders": defineRegisteredOperation({
    id: "connections.source_folders",
    method: "GET",
    path: "/api/v1/connections/:name/source-folders",
    summary:
      "List the folders inside one folder of a document source, to choose a Knowledge Base's folders",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:read",
    requires: [],
    effect: "reading",
    query: connectionSourceFoldersQuerySchema,
    response: json(connectionSourceFoldersSchema),
    errors: ["NOT_FOUND", "CONFLICT", "TIMEOUT"],
    rateClass: "read"
  }),
  // A path of its own: `agent-tools` would be a valid Connection name under `/connections/`.
  "connections.connector_types": defineRegisteredOperation({
    id: "connections.connector_types",
    method: "GET",
    path: "/api/v1/connector-types",
    summary: "List the Connector types a person who may make a Connection can connect from a form",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:read",
    requires: [],
    effect: "reading",
    response: json(connectorTypeOffersSchema),
    errors: [],
    rateClass: "read"
  }),
  "connections.list_tools": defineRegisteredOperation({
    id: "connections.list_tools",
    method: "GET",
    path: "/api/v1/connection-tools",
    summary: "List the tools of the Connections the caller may read that an agent can carry",
    tag: "Connections",
    auth: "principal",
    scope: "config_assets:read",
    requires: [],
    effect: "reading",
    response: json(connectionToolsSchema),
    errors: [],
    rateClass: "read"
  })
} as const;
