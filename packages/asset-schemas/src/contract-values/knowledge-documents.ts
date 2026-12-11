/**
 * What the page of a Knowledge Base shows of one document. `pending` is added and not yet
 * searchable: waiting for its index job, being indexed or waiting for extraction. `indexed` is
 * found by search. `failed` carries one of `KNOWLEDGE_DOCUMENT_FAILURE_CODES`; Retry puts it
 * back to `pending`.
 */
export const KNOWLEDGE_DOCUMENT_STATES = ["pending", "indexed", "failed"] as const;
export type KnowledgeDocumentState = (typeof KNOWLEDGE_DOCUMENT_STATES)[number];

/**
 * The largest file a Knowledge Base takes unless release config sets `knowledge.maxFileBytes`.
 * A larger file is refused when it is added or fetched, with the limit named.
 */
export const KNOWLEDGE_FILE_MAX_BYTES = 100 * 1024 * 1024;

/**
 * The most text one document carries through the write contracts, however large its file and
 * whatever `knowledge.maxFileBytes` says. A TXT or Markdown file is its own text, so it is
 * refused above this when it is added or fetched; extraction fails a PDF, DOCX, XLSX or PPTX
 * whose text passes it with `knowledge_file_over_limit`.
 */
export const KNOWLEDGE_DOCUMENT_TEXT_MAX_BYTES = 25 * 1024 * 1024;

/**
 * The most `knowledge.maxFileBytes` may be. A file added by hand is read whole into memory, and
 * extraction reads every file whole, so the bound holds the memory one add or one extraction takes. Document
 * extraction checks a file against it, since the instance's own limit applied when the file was
 * added or fetched.
 */
export const KNOWLEDGE_FILE_MAX_BYTES_CEILING = 256 * 1024 * 1024;

/**
 * Why a document was not indexed. The first five and `knowledge_file_too_many_pages` can also
 * come from the extraction of a PDF or DOCX (`KNOWLEDGE_EXTRACTION_FAILURE_CODES` in core); the
 * rest are the index job's own. The list only gains members.
 */
export const KNOWLEDGE_DOCUMENT_FAILURE_CODES = [
  // The extractor does not read the file's format.
  "knowledge_file_format_unsupported",
  // The file is over a limit of the extraction: its size or the size of its text.
  "knowledge_file_over_limit",
  // The file is corrupt, encrypted, or not the format it claims.
  "knowledge_file_unreadable",
  // The copy the Knowledge Base owns, or its bytes, are gone.
  "knowledge_file_missing",
  // Extraction failed on every attempt.
  "knowledge_extraction_failed",
  // A PDF or DOCX on an instance without document processing.
  "knowledge_file_format_unavailable",
  // A text file whose bytes are not text.
  "knowledge_text_unreadable",
  // No text to search, such as a scanned PDF without a text layer.
  "knowledge_text_empty",
  // Indexing failed on every attempt.
  "knowledge_index_failed",
  // A PDF or DOCX with more pages than `knowledge.maxPagesPerDocument`, counted before its text
  // is read.
  "knowledge_file_too_many_pages",
  // A built-in or Workflow processor returned output outside its contract.
  "knowledge_processor_output_invalid",
  // Conversion exceeded its page-aware deadline.
  "knowledge_conversion_timeout"
] as const;
export type KnowledgeDocumentFailureCode = (typeof KNOWLEDGE_DOCUMENT_FAILURE_CODES)[number];

/**
 * Why a `pending` document waits, where it waits for something other than its turn. It goes on
 * by itself once the cause is gone.
 */
export const KNOWLEDGE_DOCUMENT_WAIT_CODES = [
  // A usage limit of the instance or the workspace refuses the embedding calls. Indexing goes
  // on when the limit resets or is raised.
  "knowledge_usage_limit_reached"
] as const;
export type KnowledgeDocumentWaitCode = (typeof KNOWLEDGE_DOCUMENT_WAIT_CODES)[number];

/** A released Managed File keeps its identity; original bytes live at the synced source. */
export const MANAGED_FILE_STATUSES = ["available", "released", "deleted"] as const;
