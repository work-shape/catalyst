import { z } from "zod";
import { KNOWLEDGE_DOCUMENT_TEXT_MAX_BYTES } from "./contract-values/knowledge-documents";
import { operationBatchResultSchema, workflowDatasetReferenceSchema } from "./operation-batch";

// KBW-0 freezes these contracts before KBW-1, PROC-W and REC-W implement them. These
// descriptors register no callable operations or HTTP routes. Content is never audit data.

const id = z.string().min(1).max(200);
const count = z.number().int().min(0);
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const text = z
  .string()
  .max(KNOWLEDGE_DOCUMENT_TEXT_MAX_BYTES)
  .refine(
    (value) => new TextEncoder().encode(value).byteLength <= KNOWLEDGE_DOCUMENT_TEXT_MAX_BYTES,
    {
      message: `Document text exceeds ${KNOWLEDGE_DOCUMENT_TEXT_MAX_BYTES} bytes`
    }
  );

/** How long an origin link may be. */
export const KNOWLEDGE_ORIGIN_LINK_MAX_CHARS = 4_000;

/** What an edit did to the origin link of a document: entered or changed it, or cleared it. */
export const KNOWLEDGE_ORIGIN_LINK_CHANGES = ["set", "cleared"] as const;

/**
 * Query or fragment parameters that carry a credential: a link holding one would let whoever
 * reads it reach the original without the source's own sign-in. Compared in lower case. Best
 * effort: a token in the path, in a hash route or under another name passes, since share links
 * can't be detected reliably.
 */
const CREDENTIAL_PARAMETERS = new Set([
  "access_token",
  "id_token",
  "refresh_token",
  "token",
  "auth",
  "authorization",
  "apikey",
  "api_key",
  "password",
  "secret",
  "client_secret",
  "sig",
  "signature",
  "x-amz-signature",
  "x-amz-credential",
  "x-amz-security-token",
  "x-goog-signature",
  "x-goog-credential"
]);

/** Whether a parsed web address carries a credential: a user or password, or a token parameter. */
function carriesCredential(link: string): boolean {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return false;
  }
  if (url.username !== "" || url.password !== "") return true;
  const fragment = url.hash.startsWith("#") ? url.hash.slice(1) : url.hash;
  return [url.searchParams, new URLSearchParams(fragment)].some((parameters) =>
    [...parameters.keys()].some((key) => CREDENTIAL_PARAMETERS.has(key.toLowerCase()))
  );
}

/**
 * Where a person opens the original of a document at its source (DS-6b): an `http` or `https`
 * address and nothing else, never one that carries a credential. The source's own sign-in
 * decides who reaches the original; a token in the link would decide it in its place.
 */
export const knowledgeOriginLinkSchema = z
  .url({ protocol: /^https?$/u, error: "An origin link is an http or https address" })
  .max(KNOWLEDGE_ORIGIN_LINK_MAX_CHARS)
  .refine((link) => !carriesCredential(link), {
    error:
      "An origin link names where the original is and carries no sign-in: leave out a user, a password and any token or signature parameter"
  });

/** Reserved until CONN-DL: the Workflow's account must be allowed to use this Connection. */
export const knowledgeIngestFetchSchema = z.strictObject({
  connection: id,
  operation: id,
  input: z.record(z.string(), z.json())
});

const ingestItemIdentity = z.strictObject({
  itemId: id,
  version: id,
  name: z.string().min(1).max(1_000),
  path: z.string().startsWith("/").max(4_000).optional(),
  originLink: knowledgeOriginLinkSchema.optional(),
  metadata: z.record(z.string(), z.json()).optional(),
  text: z.never().optional(),
  fileId: z.never().optional(),
  fetch: z.never().optional(),
  youtube: z.never().optional()
});

// Owner-supplied timed captions, never a request to fetch a video. A row is one
// source item, including on an invalid refresh, so a complete pass still names it.
// The cue count and length bound even a fully multi-byte transcript below 25 MiB.
const captionTime = z.number().int().min(0).max(359_999_999);
const youtubeCaptions = z.strictObject({
  itemId: z.string().regex(/^youtube:[A-Za-z0-9_-]{11}$/u),
  text: z.never().optional(),
  fileId: z.never().optional(),
  fetch: z.never().optional(),
  youtube: z.strictObject({
    rightsConfirmed: z.literal(true),
    title: z
      .string()
      .trim()
      .min(1)
      .max(150)
      .regex(/^[^/\\\p{Cc}]+$/u),
    cues: z
      .array(
        z.strictObject({
          startMs: captionTime,
          endMs: captionTime,
          text: z
            .string()
            .trim()
            .min(1)
            .max(512)
            .regex(/^[^\p{Cc}]+$/u)
        })
      )
      .min(1)
      .max(10_000)
      .refine(
        (cues) =>
          cues.every(
            (cue, i) => cue.endMs > cue.startMs && cue.startMs >= (cues[i - 1]?.startMs ?? 0)
          ),
        "Expected positive cue durations in start-time order"
      )
  })
});

/** Exactly one content, in both the TypeScript type and the runtime schema. */
export const knowledgeIngestItemSchema = z
  .union(
    [
      ingestItemIdentity.extend({ text }),
      ingestItemIdentity.extend({ fileId: id }),
      ingestItemIdentity.extend({ fetch: knowledgeIngestFetchSchema }),
      youtubeCaptions
    ],
    { error: "knowledge_item_invalid: Supply exactly one of text, fileId, fetch or youtube" }
  )
  .superRefine((item, context) => {
    if (item.fetch !== undefined)
      context.addIssue({
        code: "custom",
        path: ["fetch"],
        message: "not_supported_yet: fetch arrives with CONN-DL; supply text or fileId"
      });
  });
export type KnowledgeIngestItem = z.infer<typeof knowledgeIngestItemSchema>;

export const knowledgeIngestInputSchema = z.union([
  z.strictObject({ items: z.array(knowledgeIngestItemSchema), complete: z.boolean().optional() }),
  z.strictObject({ dataset: workflowDatasetReferenceSchema, complete: z.boolean().optional() })
]);
export const knowledgeIngestOutputSchema = operationBatchResultSchema.extend({
  accepted: count,
  withdrawn: count
});
export const knowledgeWithdrawInputSchema = z.strictObject({ itemIds: z.array(id).min(1) });
export const knowledgeWithdrawOutputSchema = z.strictObject({ withdrawn: count });
/** The most documents one call of `pending` hands out: each brings a dataset of its pages. */
export const KNOWLEDGE_PENDING_MAX_LIMIT = 1_000;
export const knowledgePendingInputSchema = z.strictObject({
  type: id.optional(),
  /** Only documents whose `changedAt` is after this time. */
  since: z.iso.datetime({ offset: true }).optional(),
  limit: z.number().int().positive().max(KNOWLEDGE_PENDING_MAX_LIMIT)
});
/**
 * One document `pending` hands out, oldest `changedAt` first. `source` is the id of the source
 * it came from, or null for a file added by hand; `path` is its path at that source, or
 * `/<name>`. `changedAt` is when its pages last changed: a new version fetched or added, or its
 * content extracted again. Pass the last row's `changedAt` as the next call's `since`.
 */
export const knowledgePendingRowSchema = z.strictObject({
  id,
  type: id,
  contentHash: hash,
  source: z.string().min(1).nullable(),
  path: z.string().startsWith("/"),
  name: z.string().min(1),
  changedAt: z.iso.datetime({ offset: true }),
  pages: workflowDatasetReferenceSchema
});
/**
 * One row of a document's `pages` dataset, in page order: an XLSX sheet or a PDF page, tables
 * as Markdown. A page longer than one dataset row goes on in the next row of the same number;
 * joining the rows of one page with a line break gives its text.
 */
export const knowledgePendingPageRowSchema = z.strictObject({
  page: z.number().int().positive(),
  text: z.string()
});
export const knowledgePendingOutputSchema = z.strictObject({
  documents: workflowDatasetReferenceSchema
});

const pageNumber = z.number().int().positive();
const range = z.strictObject({ pageFrom: pageNumber, pageTo: pageNumber });

const processorMetadataSchema = z.strictObject({
  documents: z.array(range).min(1),
  sections: z.array(range.extend({ title: z.string().min(1) })).optional(),
  fields: z.record(z.string(), z.json())
});

/**
 * A processor returns logical documents and page text (tables as Markdown), optional
 * section boundaries and fields. Chunking and vectors remain the platform's. This is the
 * single validator for built-ins and Workflow write-back; every refusal has the code
 * knowledge_processor_output_invalid. Fields' declared JSON Schema is checked by PROC-1.
 */
export const knowledgeProcessorOutputSchema = processorMetadataSchema
  .extend({
    // Count stays unbounded here: PROC-1/PROC-W must enforce the instance's
    // knowledge.maxPagesPerDocument at runtime (KB-ISO-3a), not a new contract cap.
    pages: z.array(z.strictObject({ page: pageNumber, text })).min(1)
  })
  .superRefine((output, context) => {
    const pages = new Set(output.pages.map((page) => page.page));
    if (
      output.pages.some(
        (page, index) => index > 0 && page.page <= (output.pages[index - 1]?.page ?? 0)
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["pages"],
        message: "knowledge_processor_output_invalid: Pages must be ascending and unique"
      });
    }
    const bytes = output.pages.reduce(
      (size, page) => size + new TextEncoder().encode(page.text).byteLength,
      0
    );
    if (bytes > KNOWLEDGE_DOCUMENT_TEXT_MAX_BYTES)
      context.addIssue({
        code: "custom",
        path: ["pages"],
        message: "knowledge_processor_output_invalid: Document text exceeds the per-document limit"
      });
    for (const field of ["documents", "sections"] as const) {
      output[field]?.forEach((entry, index) => {
        if (
          entry.pageFrom > entry.pageTo ||
          !pages.has(entry.pageFrom) ||
          !pages.has(entry.pageTo)
        ) {
          context.addIssue({
            code: "custom",
            path: [field, index],
            message:
              "knowledge_processor_output_invalid: Page range must be ordered and inside the document"
          });
        }
      });
    }
  });
export type KnowledgeProcessorOutput = z.infer<typeof knowledgeProcessorOutputSchema>;

export const knowledgePutProcessedInputSchema = z.strictObject({
  items: z.union([
    z.array(
      z.strictObject({
        documentId: id,
        contentHash: hash,
        workflowRevision: id,
        // Mirror pending: page text lives outside step values and item dataset rows.
        // PROC-W resolves the pages and validates the full processor output above.
        output: processorMetadataSchema.extend({ pages: workflowDatasetReferenceSchema })
      })
    ),
    workflowDatasetReferenceSchema
  ])
});
export const knowledgeFieldValueSchema = z.json();
export const knowledgeExtractFieldsInputSchema = z.strictObject({
  documentId: id,
  schema: z.record(z.string(), knowledgeFieldValueSchema)
});
export const knowledgeExtractFieldsOutputSchema = z.strictObject({
  droppedFields: z.number().int().nonnegative().optional(),
  failedFields: z.number().int().nonnegative().optional(),
  path: z.string(),
  date: z.iso.date().nullable(),
  type: id,
  fields: z.record(
    z.string(),
    z.strictObject({ value: knowledgeFieldValueSchema, page: pageNumber, quote: z.string().min(1) })
  )
});

/** Created by the first ingest, never authored in kb.yaml; the id cannot collide with a connector source. */
export const knowledgeWorkflowSourceSchema = z
  .strictObject({
    id: z.string().startsWith("workflow:"),
    kind: z.literal("workflow"),
    workflowId: z.string().regex(/^[a-z][a-z0-9_-]{0,62}$/u)
  })
  .refine(
    (source) =>
      source.id === `workflow:${source.workflowId}` ||
      (source.id.startsWith(`workflow:${source.workflowId}@`) &&
        /^[1-9][0-9]{0,9}$/u.test(source.id.slice(`workflow:${source.workflowId}@`.length))),
    {
      path: ["id"],
      message:
        "A Workflow source id is workflow:<workflowId>@<the revision that created the Workflow>"
    }
  );
export type KnowledgeWorkflowSource = z.infer<typeof knowledgeWorkflowSourceSchema>;

/** Contract inventory; completion, batch and dataset are present only where the table declares them. */
export const knowledgeWriteContracts = {
  ingest: {
    description:
      "Ingest items or a dataset into the calling data Workflow's source; complete promises a full pass, withdrawn only after the run succeeds.",
    inputSchema: knowledgeIngestInputSchema,
    outputSchema: knowledgeIngestOutputSchema,
    effect: "changing",
    right: "knowledge_base.ingest",
    keyLevel: "write",
    completion: "async",
    batch: true
  },
  withdraw: {
    description:
      "Withdraw item ids from the calling Workflow's source; removed from search immediately.",
    inputSchema: knowledgeWithdrawInputSchema,
    outputSchema: knowledgeWithdrawOutputSchema,
    effect: "changing",
    right: "knowledge_base.ingest",
    keyLevel: "write"
  },
  pending: {
    description:
      "Pull indexed documents of a type whose pages changed after a time, oldest change first, as a dataset; each row's page text is another dataset reference.",
    inputSchema: knowledgePendingInputSchema,
    outputSchema: knowledgePendingOutputSchema,
    rowSchema: knowledgePendingRowSchema,
    effect: "reading",
    right: "knowledge_base.read",
    keyLevel: "read",
    dataset: true
  },
  put_processed: {
    description:
      "Write processor output by document, content hash and Workflow revision, with pages as a dataset reference like pending; the platform validates, chunks and indexes it, with per-item outcomes.",
    inputSchema: knowledgePutProcessedInputSchema,
    outputSchema: operationBatchResultSchema,
    effect: "changing",
    right: "knowledge_base.ingest",
    keyLevel: "write",
    batch: true
  },
  extract_fields: {
    description:
      "Extract fields by schema through the approved model binding within the Knowledge Base budget; each value carries page and quote evidence.",
    inputSchema: knowledgeExtractFieldsInputSchema,
    outputSchema: knowledgeExtractFieldsOutputSchema,
    effect: "reading",
    right: "knowledge_base.read",
    keyLevel: "read"
  }
} as const;

/** Records rules belong to the Data Store; kb.yaml must never hold them. */
export const knowledgeRecordsRefusalSchema = z
  .never({
    error:
      "'records' belongs in store.yaml. A data Workflow proposes fields into the Data Store's records mechanism."
  })
  .optional();

export type KnowledgeIngestInput = z.infer<typeof knowledgeIngestInputSchema>;
export type KnowledgeIngestOutput = z.infer<typeof knowledgeIngestOutputSchema>;
export type KnowledgeIngestFetch = z.infer<typeof knowledgeIngestFetchSchema>;
export type KnowledgeWithdrawInput = z.infer<typeof knowledgeWithdrawInputSchema>;
export type KnowledgeWithdrawOutput = z.infer<typeof knowledgeWithdrawOutputSchema>;
export type KnowledgePendingInput = z.infer<typeof knowledgePendingInputSchema>;
export type KnowledgePendingRow = z.infer<typeof knowledgePendingRowSchema>;
export type KnowledgePendingPageRow = z.infer<typeof knowledgePendingPageRowSchema>;
export type KnowledgePendingOutput = z.infer<typeof knowledgePendingOutputSchema>;
export type KnowledgePutProcessedInput = z.infer<typeof knowledgePutProcessedInputSchema>;
export type KnowledgeExtractFieldsInput = z.infer<typeof knowledgeExtractFieldsInputSchema>;
export type KnowledgeExtractFieldsOutput = z.infer<typeof knowledgeExtractFieldsOutputSchema>;
