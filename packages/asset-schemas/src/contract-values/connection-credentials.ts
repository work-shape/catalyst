/**
 * The states of a person's own token on a personal MCP Connection (PMCP-6). `needs_reconnect`:
 * the server refused it, and it was deleted.
 */
export const CONNECTION_OWN_TOKEN_STATES = ["set", "not_set", "needs_reconnect"] as const;
export type ConnectionOwnTokenState = (typeof CONNECTION_OWN_TOKEN_STATES)[number];
/** How a person's own token is sent: as a Bearer token, or under a header the Connection names. */
export const CONNECTION_OWN_TOKEN_SCHEMES = ["bearer", "header", "password"] as const;
export type ConnectionOwnTokenScheme = (typeof CONNECTION_OWN_TOKEN_SCHEMES)[number];
/** How a person signs in to an own-server catalogue entry (PMCP-CAT): at the service, or a token. */
export const OWN_SERVER_SIGN_INS = ["oauth", "token"] as const;
export type OwnServerSignIn = (typeof OWN_SERVER_SIGN_INS)[number];

/** Shared account, or the acting person's own account. */
export const CONNECTION_CREDENTIAL_MODES = ["shared", "user"] as const;
export type ConnectionCredentialMode = (typeof CONNECTION_CREDENTIAL_MODES)[number];

/**
 * The state of a Connection's sign-in. `connected`: calls use it. `needs_reconnect`: the
 * outside system refused it and a new sign-in is needed. `revoked`: someone disconnected it,
 * or its Connection went away.
 */
export const CONNECTION_BINDING_STATES = ["connected", "needs_reconnect", "revoked"] as const;
export type ConnectionBindingState = (typeof CONNECTION_BINDING_STATES)[number];

/** What a chat Connection proposal's card needs to start setup or sign-in. */
export const CONNECTION_PROPOSAL_STATES = ["ready", "needs_setup"] as const;
export type ConnectionProposalState = (typeof CONNECTION_PROPOSAL_STATES)[number];
export const CONNECTION_PROPOSAL_BINDING_STATES = [
  "connected",
  "needs_reconnect",
  "not_connected"
] as const;
export type ConnectionProposalBindingState = (typeof CONNECTION_PROPOSAL_BINDING_STATES)[number];
/** How a Connection that is no OAuth sign-in takes the person's secret (CHAT-CONN-3). */
export const CONNECTABLE_SIGN_INS = ["password", "token"] as const;
export type ConnectableSignIn = (typeof CONNECTABLE_SIGN_INS)[number];

/** What a refused call of a personal Connection needs of its person: a first or a new sign-in. */
export const CONNECTION_SIGN_IN_NEEDS = ["not_connected", "needs_reconnect"] as const;
export type ConnectionSignInNeed = (typeof CONNECTION_SIGN_IN_NEEDS)[number];

/**
 * How a Connection that signs in with OAuth has its client: registered by the platform
 * (Dynamic Client Registration), issued by the provider and named in the settings, or the
 * operator's managed client of release config (`infrastructure.oauthClients`, MS-APP-1).
 */
export const CONNECTION_OAUTH_REGISTRATIONS = ["dcr", "preregistered", "managed"] as const;
export type ConnectionOAuthRegistration = (typeof CONNECTION_OAUTH_REGISTRATIONS)[number];

/**
 * What the provider answered to the revocation of a sign-in (RFC 7009): it confirmed, it
 * failed or was not reached, or it lists no revocation endpoint and was sent nothing.
 */
export const CONNECTION_PROVIDER_REVOCATIONS = ["confirmed", "failed", "not_offered"] as const;
export type ConnectionProviderRevocation = (typeof CONNECTION_PROVIDER_REVOCATIONS)[number];
