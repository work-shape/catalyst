/** What an instance takes from outside its own processes. A closed list. */
export const PROVIDER_PORTS = ["models", "mail", "objectStorage", "sandbox", "secrets"] as const;
export type ProviderPort = (typeof PROVIDER_PORTS)[number];

/**
 * Where a provider processes the data an instance sends it. Only `eu` admits personal
 * Connections; other short strings describe routes outside that boundary.
 */
export const PROVIDER_REGIONS = ["eu", "global"] as const;
export type ProviderRegion = string;

/**
 * Why a check failed. Product-owned and closed: it is all of a failure that reaches a log, the
 * API or a page, so a provider's own error text, which can repeat a key or an address, cannot.
 */
export const PROVIDER_CHECK_ERROR_CLASSES = [
  "unreachable",
  "timeout",
  "access_denied",
  "not_found",
  // The bucket an object store is configured with does not exist. The check creates none.
  "bucket_missing",
  "rejected",
  "failed"
] as const;
export type ProviderCheckErrorClass = (typeof PROVIDER_CHECK_ERROR_CLASSES)[number];

export const INFRASTRUCTURE_SECRET_STATES = ["set", "missing"] as const;

export const INFRASTRUCTURE_WITHHELD_FIELDS = ["endpointHost", "bucket"] as const;

export const OPENAI_COMPATIBLE_APIS = ["chat_completions", "responses"] as const;

export const MODEL_PROVIDER_AUTH_MODES = ["bearer", "api-key"] as const;

export const WEB_SOURCE_PROVIDERS = [
  "openai-native",
  "serper",
  "tavily",
  "firecrawl",
  "browserbase",
  "direct"
] as const;
export type WebSourceProvider = (typeof WEB_SOURCE_PROVIDERS)[number];
