/**
 * `unchecked` until the first check; `preparing` while the store a Knowledge Base of documents
 * owns is still being made; then `ok` or `needs_attention`.
 */
export const KNOWLEDGE_BASE_STATUSES = ["unchecked", "preparing", "ok", "needs_attention"] as const;
export type KnowledgeBaseStatus = (typeof KNOWLEDGE_BASE_STATUSES)[number];

/**
 * The embedding of a Knowledge Base that searches by meaning. `current`: its index embeds with
 * the model it is set to. `reindex_needed`: the index's model is gone from the instance, so
 * search answers by words and titles alone. `reindex_available`: it is set to another model
 * than its index uses. `reindexing`: a new index is being built beside the one search reads.
 * `none`: nothing is embedded yet.
 */
export const KNOWLEDGE_EMBEDDING_STATES = [
  "current",
  "reindex_needed",
  "reindex_available",
  "reindexing",
  "none"
] as const;

/**
 * The ranked lists a search on the built-in backend fuses: cosine distance to the query's
 * embedding, German and English full text, and the words of a document's title and file name.
 */
export const KNOWLEDGE_SEARCH_SIGNALS = ["semantic", "keyword", "title"] as const;
export type KnowledgeSearchSignal = (typeof KNOWLEDGE_SEARCH_SIGNALS)[number];

export const KNOWLEDGE_CHECK_STATUSES = [
  "preparing",
  "ok",
  "needs_attention"
] as const satisfies readonly KnowledgeBaseStatus[];
