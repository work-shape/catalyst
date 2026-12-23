import {
  AGENT_PREVIEW_SOURCES,
  CONVERSATION_TITLE_MAX_CHARS,
  FOLLOW_UP_MODES,
  FOLLOW_UP_STATUSES,
  PRIVATE_PART_STATES,
  TOOL_DECISION_MODES,
  TOOL_DECISION_OUTCOMES
} from "@work-shape/catalyst-asset-schemas";
import {
  AGENT_RUN_FAILURE_CATEGORIES,
  AGENT_RUN_STATUSES,
  ARTIFACT_PREVIEW_IMAGE_FORMATS,
  ARTIFACT_PREVIEW_IMAGE_MIME_TYPES,
  ATTACHMENT_CREATE_OUTCOMES,
  CHAT_MESSAGE_ROLES,
  RECALL_ROLES,
  CONNECTION_SIGN_IN_NEEDS,
  CONVERSATION_ATTACHMENT_STATUSES,
  CONVERSATION_VISIBILITIES,
  DECIDED_APPROVAL_REQUEST_STATUSES,
  ENDED_APPROVAL_EXECUTIONS,
  MESSAGE_FINISH_STATUSES,
  MODEL_FALLBACK_REASONS,
  MODEL_USAGE_LIMIT_PERIODS,
  MODEL_USAGE_LIMIT_METRICS,
  MODEL_USAGE_LIMIT_SCOPES,
  STRUCTURED_DATA_REVIEW_REASONS,
  TOOL_CALL_STATES,
  WEB_SOURCE_PROVIDERS
} from "@work-shape/catalyst-asset-schemas";
import { z } from "zod";
import { reasoningEffortSchema, safeConfigSchema } from "./configuration";
import { chatInputCheckSchema, guardrailAnswerRefSchema } from "./guardrail-answers";
import { projectFileChangeSchema } from "./projects";
import { localeCodeSchema, timestampSchema } from "./shared";

/** An opaque pointer. The server alone resolves it under the reader's rights. */
export const conversationRecordRefSchema = z
  .object({
    module: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+$/u)
      .max(64),
    type: z.string().min(1).max(64),
    id: z.string().min(1).max(256)
  })
  .strict();
export type ConversationRecordRef = z.infer<typeof conversationRecordRefSchema>;

export const conversationVisibilitySchema = z.enum(CONVERSATION_VISIBILITIES);

/**
 * The asset a conversation is about, such as `{ kind: "workflow", name: "month-end" }`. The
 * agent of such a conversation is given the tools that read, check and save a draft of that
 * asset, bound to it by the server.
 */
export const conversationSubjectSchema = z.object({
  kind: z.string().min(1).max(64),
  name: z.string().min(1).max(200)
});

/**
 * Where a conversation's first saves create an agent, skill or guardrail: `instance` for one
 * started under Studio's scope "Instance". Set when the conversation is created, never changed.
 */
export const conversationCreationTargetSchema = z.literal("instance");

/** A member a private chat's creator named, as every reader of the chat sees them. */
export const conversationPersonSchema = z.object({
  userId: z.string(),
  /** The person's name as the instance holds it now, for the chat's other readers. */
  displayLabel: z.string(),
  addedAt: timestampSchema,
  /**
   * Deactivated, or their deletion was requested: they read nothing while they cannot sign in,
   * and the panel shows them so, with Remove (CHAT-SHARE-6b).
   */
  deactivated: z.literal(true).optional()
});

export const conversationSchema = z.object({
  id: z.string(),
  clientInstanceId: z.string(),
  collaborationWorkspaceId: z.string(),
  createdByUserId: z.string(),
  createdByExternalUserId: z.string(),
  visibility: conversationVisibilitySchema,
  title: z.string(),
  status: z.string(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  retainedUntil: timestampSchema,
  deletedAt: timestampSchema.optional(),
  /** The asset the conversation is about. Missing on a conversation about none. */
  subject: conversationSubjectSchema.optional(),
  recordRef: conversationRecordRefSchema.optional(),
  /** Resolved for this reader and response only. */
  recordTitle: z.string().optional(),
  recordPage: z.string().optional(),
  /** `instance`: its first saves create agents, skills and guardrails for the instance. */
  creationTarget: conversationCreationTargetSchema.optional(),
  /** The project of its workspace it is in; its readers are the project's audience. */
  projectId: z.string().optional(),
  /**
   * The members of its workspace its creator named, who read and write in this private chat
   * while members (CHAT-SHARE). Empty on every other conversation; a run thread carries its
   * root's.
   */
  people: z.array(conversationPersonSchema),
  /**
   * The creator's name, on a chat that names people: its other readers see who started it and
   * who wrote each turn. Missing on every other conversation.
   */
  createdByDisplayLabel: z.string().optional()
});

/** Names a member of the chat's workspace to read and write in it (CHAT-SHARE). */
export const addConversationPersonRequestSchema = z.object({ userId: z.string().min(1) }).strict();

/** What a removal or a leave did: false where the person was not named. */
export const conversationPersonRemovedSchema = z.object({
  conversationId: z.string(),
  userId: z.string(),
  removed: z.boolean()
});

/** The longest search text of `conversations.share_candidates`, in characters. */
export const SHARE_CANDIDATES_QUERY_MAX_CHARS = 200;
/** How many candidates `conversations.share_candidates` answers at most. */
export const SHARE_CANDIDATES_LIMIT_MAX = 50;

export const shareCandidatesQuerySchema = z.object({
  /**
   * A prefix of a name or of a word of it, or an email. Among the people offered, a prefix of
   * an email matches too. From two letters a name prefix also finds active people of the
   * instance, and an email the person whose whole address it is (CHAT-SHARE-6).
   */
  query: z.string().trim().min(1).max(SHARE_CANDIDATES_QUERY_MAX_CHARS).optional(),
  limit: z.coerce.number().int().min(1).max(SHARE_CANDIDATES_LIMIT_MAX).default(5)
});

/**
 * A person the chat's creator may name. Without a search, or with one letter: those they know
 * from the workspace, one they named before in it, then one who last wrote in a chat of it the
 * creator reads. From two letters the search adds active people of the instance whose name or a
 * word of it starts so, members of the workspace first, and the person whose whole email it is
 * (CHAT-SHARE-6). `email` is present only where the query typed its start or where two people
 * share a name; `hasAccess` marks those already named; `member` is false for a person outside
 * the workspace, who would read this chat alone.
 */
export const conversationShareCandidateSchema = z.object({
  userId: z.string(),
  displayLabel: z.string(),
  /** Only where the search typed the start of it, or to tell two of the same name apart. */
  email: z.string().optional(),
  /** Named on the chat already: shown, never named again. The creator is never offered. */
  hasAccess: z.boolean(),
  /** A member of the chat's workspace; one who is not would read this chat alone. */
  member: z.boolean()
});

/**
 * What the caller is offered in a chat they read: its workspace by name, whether they read it
 * from outside that workspace (CHAT-SHARE-6), and the agents their turns may run there, with
 * the one a turn runs where the chat's agent is not among them. A reader from outside is
 * offered the instance's agents only; with none, they read along.
 */
export const conversationReaderOfferSchema = z.object({
  workspace: z.object({ id: z.string(), name: z.string() }),
  outside: z.boolean(),
  defaultAgentName: z.string().optional(),
  /** As `workspaces.agents.list` lists them: those the caller's own turns here may run. */
  agents: safeConfigSchema.shape.agents
});

export const conversationShareCandidatesSchema = z.object({
  candidates: z.array(conversationShareCandidateSchema)
});

export const moveConversationRequestSchema = z.object({
  collaborationWorkspaceId: z.string().min(1),
  visibility: conversationVisibilitySchema.optional()
});

export const messageMetadataVersionSchema = z.literal(1);

export const storedReasoningSummarySchema = z.object({
  id: z.string(),
  text: z.string()
});

export const storedModelContextSnapshotSchema = z.object({
  inputTokens: z.number(),
  compactThresholdTokens: z.number(),
  compacted: z.boolean()
});

const storedModelFallbackBindingSchema = z.object({
  bindingId: z.string(),
  /** The model id the binding asks for: what the line shows, tidied, where it has no label. */
  model: z.string(),
  /** The name release config gives the model. */
  label: z.string().optional()
});

export const storedModelFallbackSchema = z.object({
  from: storedModelFallbackBindingSchema,
  to: storedModelFallbackBindingSchema,
  reason: z.enum(MODEL_FALLBACK_REASONS)
});

export const storedToolCallSchema = z.object({
  toolCallId: z.string(),
  toolName: z.string(),
  input: z.unknown()
});

export const webSourceSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string().optional(),
  provider: z.enum(WEB_SOURCE_PROVIDERS),
  query: z.string().optional(),
  retrievedAt: timestampSchema.optional(),
  snippet: z.string().optional(),
  contentHash: z.string().optional(),
  resultPosition: z.number().optional()
});

const knowledgeCitationSourceSchema = z.object({
  ref: z.string().regex(/^K[1-9][0-9]*$/),
  knowledgeBase: z.string().min(1),
  documentId: z.string().min(1),
  fileId: z.string().min(1),
  fileName: z.string().min(1),
  page: z.number().int().positive().optional(),
  sheet: z.string().min(1).optional(),
  originLink: z.string().optional(),
  /** The date the cited synced document states of its version, shown on its chip. ISO. */
  statedAt: z.string().optional(),
  /** When the platform fetched it, shown on the chip where no date is stated. ISO. */
  retrievedAt: z.string().optional()
});

export const messageCitationSchema = z.object({
  sourceId: z.string(),
  label: z.string().optional(),
  quote: z.string().optional(),
  characterRange: z
    .object({
      start: z.number(),
      end: z.number()
    })
    .optional()
});

export const userMessageMetadataSchema = z.object({
  version: messageMetadataVersionSchema,
  kind: z.literal("user_message"),
  // Provenance only: the private frozen config remains in the worker's stored message.
  preview: z
    .object({
      agentId: z.string(),
      revision: z.number().int().positive(),
      source: z.enum(AGENT_PREVIEW_SOURCES)
    })
    .optional(),
  attachmentManifest: z.unknown(),
  /** Set on a message its person steered into their running turn (FU-2). */
  steered: z
    .object({
      runId: z.string(),
      followUpId: z.string(),
      authorUserId: z.string(),
      typedAt: timestampSchema
    })
    .optional()
});

export const assistantToolCallsMessageMetadataSchema = z.object({
  version: messageMetadataVersionSchema,
  kind: z.literal("assistant_tool_calls"),
  runId: z.string(),
  toolCalls: z.array(storedToolCallSchema),
  reasoning: z.array(storedReasoningSummarySchema).optional(),
  modelContext: storedModelContextSnapshotSchema.optional()
});

export const assistantFinalMessageMetadataSchema = z.object({
  version: messageMetadataVersionSchema,
  kind: z.literal("assistant_final"),
  runId: z.string(),
  finishStatus: z.enum(MESSAGE_FINISH_STATUSES),
  cancellationReason: z.string().optional(),
  reasoning: z.array(storedReasoningSummarySchema).optional(),
  sources: z.array(webSourceSchema).optional(),
  knowledgeSources: z.array(knowledgeCitationSourceSchema).optional(),
  citations: z.array(messageCitationSchema).optional(),
  modelContext: storedModelContextSnapshotSchema.optional(),
  /** The run switched to its binding's fallback, which wrote this answer. */
  modelFallback: storedModelFallbackSchema.optional()
});

export const toolResultMessageMetadataSchema = z.object({
  version: messageMetadataVersionSchema,
  kind: z.literal("tool_result"),
  runId: z.string(),
  toolCallId: z.string(),
  toolName: z.string(),
  input: z.unknown(),
  result: z.unknown(),
  modelOutput: z.string(),
  projectionNotice: z.record(z.string(), z.unknown()).optional()
});

export const approvalDecisionMessageMetadataSchema = z.object({
  version: messageMetadataVersionSchema,
  kind: z.literal("approval_decision"),
  requestId: z.string(),
  requestKind: z.string(),
  status: z.enum(DECIDED_APPROVAL_REQUEST_STATUSES),
  decidedBy: z.string(),
  decidedByLabel: z.string(),
  decidedAt: timestampSchema,
  summary: z.string(),
  comment: z.string().optional(),
  /** User id of the requester. Absent on decisions stored before it was recorded. */
  requestedBy: z.string().optional(),
  /**
   * What became of an approved change that ran after the decision. Absent where the change
   * was applied with the decision.
   */
  execution: z.enum(ENDED_APPROVAL_EXECUTIONS).optional()
});

export const agentRuntimeMessageMetadataSchema = z.discriminatedUnion("kind", [
  approvalDecisionMessageMetadataSchema,
  userMessageMetadataSchema,
  assistantToolCallsMessageMetadataSchema,
  assistantFinalMessageMetadataSchema,
  toolResultMessageMetadataSchema
]);

export const messageMetadataSchema = z
  .object({
    agentRuntime: z
      .union([agentRuntimeMessageMetadataSchema, z.record(z.string(), z.unknown())])
      .optional(),
    display: z.unknown().optional()
  })
  .catchall(z.unknown());

export const messageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  clientInstanceId: z.string(),
  role: z.enum(CHAT_MESSAGE_ROLES),
  text: z.string(),
  createdAt: timestampSchema,
  metadata: messageMetadataSchema.optional(),
  /**
   * Who sent a person's message, in a chat more than one person reads or more than one person
   * wrote in (SPC-1): their turns stay attributed after they leave it or are removed. Missing
   * where the account is gone.
   */
  author: z.object({ userId: z.string(), displayLabel: z.string() }).optional(),
  /**
   * The private part of a run the message belongs to (SPC-3): its sender's own data in a chat
   * others read. Only the sender, in their own session, reads such a message before they share
   * it; once shared, everyone reads its answer text.
   */
  privatePartId: z.string().optional()
});

/** What became of a private part: waiting for its sender, shared, or discarded (SPC-3). */
export const privatePartStateSchema = z.enum(PRIVATE_PART_STATES);

/**
 * A run's private part in a chat others read (SPC-3): what the run brought back from its
 * sender's own Connections, from its first reading call to its end. Everyone who reads the chat
 * sees that it is there and whose it is; its content reaches its sender alone until they share
 * it.
 */
export const privatePartSchema = z.object({
  id: z.string(),
  runId: z.string(),
  owner: z.object({
    userId: z.string(),
    /** Missing where the account is gone. */
    displayLabel: z.string().optional()
  }),
  state: privatePartStateSchema,
  openedAt: timestampSchema,
  decidedAt: timestampSchema.optional()
});

export const privatePartDecisionResponseSchema = z.object({ part: privatePartSchema });

/** A search of what was said in a conversation (RECALL-1): the words, as people wrote them. */
const recallQuerySchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^\u0000]*$/u, "must not contain a NUL character");

const recallHitSchema = z.object({
  messageId: z.string(),
  role: z.enum(RECALL_ROLES),
  createdAt: timestampSchema,
  snippet: z.string()
});

export const conversationMessagesSearchQuerySchema = z.object({
  query: recallQuerySchema,
  /** Only messages stored before this one. */
  before: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(8)
});

/** The best matches, the match of each snippet marked « », and whether there are more. */
export const conversationMessagesSearchResultSchema = z.object({
  hits: z.array(recallHitSchema),
  more: z.boolean()
});

/** Without a query: the project's chats by title, newest first. */
export const projectConversationsSearchQuerySchema = z.object({
  query: recallQuerySchema.optional(),
  limit: z.coerce.number().int().min(1).max(10).default(5)
});

/**
 * The project's chats whose title or messages match, a title match first, each with at most
 * three snippets; without a query the newest titles. `more`: more chats matched.
 */
export const projectConversationsSearchResultSchema = z.object({
  conversations: z.array(
    z.object({
      conversationId: z.string(),
      title: z.string(),
      updatedAt: timestampSchema,
      titleMatch: z.boolean(),
      hits: z.array(recallHitSchema)
    })
  ),
  more: z.boolean()
});

export const draftAttachmentStatusSchema = z.enum(CONVERSATION_ATTACHMENT_STATUSES);

export const draftAttachmentSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  fileId: z.string(),
  filename: z.string(),
  mimeType: z.string().optional(),
  byteSize: z.number(),
  status: draftAttachmentStatusSchema,
  format: z.string().optional(),
  artifactRefs: z.record(z.string(), z.string()),
  processingMetadata: z.record(z.string(), z.unknown()),
  warnings: z.array(
    z.object({
      code: z.string(),
      message: z.string()
    })
  ),
  error: z.record(z.string(), z.unknown()).optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema
});

export const draftAttachmentUploadResponseSchema = z.object({
  attachment: draftAttachmentSchema,
  attachments: z.array(draftAttachmentSchema),
  outcome: z.enum(ATTACHMENT_CREATE_OUTCOMES).optional(),
  /**
   * In a chat of a project, where the upload landed in the project's folder (PRJ-2). Absent
   * where it did not: the chat is in no project, or the folder had no room left.
   */
  projectFile: projectFileChangeSchema.optional()
});

export type DraftAttachment = z.infer<typeof draftAttachmentSchema>;
export type DraftAttachmentUploadResponse = z.infer<typeof draftAttachmentUploadResponseSchema>;

export const conversationResourceBaseSchema = z.object({
  resourceId: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema
});

export const conversationResourceListItemSchema = z.discriminatedUnion("resourceType", [
  conversationResourceBaseSchema.extend({
    resourceType: z.literal("source_file"),
    attachmentId: z.string(),
    mimeType: z.string().optional(),
    preview: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("source_file"), fileId: z.string() }),
      z.object({
        kind: z.literal("artifact"),
        artifactId: z.string(),
        mimeType: z.string().optional()
      })
    ]),
    download: z.object({
      kind: z.literal("source_file"),
      fileId: z.string(),
      filename: z.string()
    })
  }),
  conversationResourceBaseSchema.extend({
    resourceType: z.literal("generated_file"),
    preview: z.object({ kind: z.literal("artifact"), artifactId: z.string() }),
    download: z.object({
      kind: z.literal("artifact"),
      artifactId: z.string(),
      filename: z.string()
    })
  }),
  conversationResourceBaseSchema.extend({
    resourceType: z.literal("analysis"),
    preview: z.object({
      kind: z.literal("typed_display"),
      display: z.record(z.string(), z.unknown())
    })
  }),
  conversationResourceBaseSchema.extend({
    resourceType: z.literal("structured_result"),
    key: z.string(),
    kind: z.string(),
    schemaVersion: z.number().int().positive(),
    revision: z.number().int().positive(),
    preview: z.object({
      kind: z.literal("typed_display"),
      display: z.record(z.string(), z.unknown())
    })
  }),
  conversationResourceBaseSchema.extend({
    resourceType: z.literal("structured_data"),
    preview: z.object({
      kind: z.literal("structured_data"),
      structuredDataResourceId: z.string()
    })
  })
]);

export const conversationResourceListResponseSchema = z.object({
  items: z.array(conversationResourceListItemSchema),
  nextCursor: z.string().optional()
});

const structuredDataValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

export const structuredDataResourceResponseSchema = z.object({
  id: z.string(),
  resourceKey: z.string(),
  title: z.string(),
  revision: z.number().int().positive(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  sections: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      fields: z.array(
        z.object({
          key: z.string(),
          label: z.string(),
          value: structuredDataValueSchema,
          attention: z
            .object({
              reason: z.enum(STRUCTURED_DATA_REVIEW_REASONS),
              message: z.string().optional()
            })
            .optional(),
          sources: z
            .array(
              z.object({
                attachmentId: z.string(),
                page: z.number().int().positive().optional(),
                filename: z.string()
              })
            )
            .optional()
        })
      )
    })
  )
});

export type StructuredDataResourceResponse = z.infer<typeof structuredDataResourceResponseSchema>;

export const artifactPreviewImagePageSchema = z.object({
  artifactId: z.string(),
  mimeType: z.enum(ARTIFACT_PREVIEW_IMAGE_MIME_TYPES),
  filename: z.string().optional(),
  pageNumber: z.number().int().positive().optional(),
  slideNumber: z.number().int().positive().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional()
});

export const artifactPreviewPendingResponseSchema = z.object({
  status: z.literal("pending"),
  artifactId: z.string(),
  queuedAt: timestampSchema.optional()
});

export const artifactPreviewReadyResponseSchema = z.object({
  status: z.literal("ready"),
  artifactId: z.string(),
  type: z.literal("image_pages"),
  format: z.enum(ARTIFACT_PREVIEW_IMAGE_FORMATS),
  pageCount: z.number().int().positive().optional(),
  truncated: z.boolean().optional(),
  pages: z.array(artifactPreviewImagePageSchema)
});

export const artifactPreviewFailedResponseSchema = z.object({
  status: z.literal("failed"),
  artifactId: z.string(),
  errorCode: z.string().optional(),
  retryable: z.boolean().optional()
});

export const artifactPreviewUnsupportedResponseSchema = z.object({
  status: z.literal("unsupported"),
  artifactId: z.string(),
  errorCode: z.string().optional()
});

export const artifactPreviewResponseSchema = z.discriminatedUnion("status", [
  artifactPreviewPendingResponseSchema,
  artifactPreviewReadyResponseSchema,
  artifactPreviewFailedResponseSchema,
  artifactPreviewUnsupportedResponseSchema
]);

export type ArtifactPreviewResponse = z.infer<typeof artifactPreviewResponseSchema>;

export const createConversationRequestSchema = z.object({
  /** Set once on a private conversation, independent of the asset subject. */
  recordRef: conversationRecordRefSchema.optional(),
  /** A build starts privately even in a workspace with shared conversations by default. */
  visibility: z.literal("private").optional(),
  title: z.string().min(1).optional(),
  collaborationWorkspaceId: z.string().min(1).optional(),
  locale: localeCodeSchema.optional(),
  /**
   * The asset the conversation is about. The caller holds the read right on it; a subject the
   * caller may not read and one that does not exist are refused alike.
   */
  subject: conversationSubjectSchema.optional(),
  /**
   * With an App of the workspace as `subject`, the new
   * conversation, of the caller's own, holds the App's current draft with all its files in
   * `apps/<name>`, as the agent's `app.edit` loads it. Needs `app.write` on the App; without it
   * nothing is created.
   */
  checkout: z.literal(true).optional(),
  /**
   * `instance` for a conversation started under Studio's scope "Instance": its first saves
   * create agents, skills and guardrails for the instance, where the person may create them
   * there, and are refused where not. Set only here; nothing changes it later.
   */
  creationTarget: conversationCreationTargetSchema.optional(),
  /**
   * A project of the target workspace the caller is in the audience of. The conversation takes
   * the project's audience: shared in a shared project, private in a private one.
   */
  projectId: z.string().min(1).optional(),
  /**
   * The caller's key for this create. A repeat under the same key, by the same person, is
   * answered with the conversation the first call created, and creates none.
   */
  idempotencyKey: z.string().min(1).max(200).optional()
});

/**
 * The person makes an asset what their conversation is about, as going to the asset's page
 * after its agent opened it does. `toolCallId` names the agent's open the step answers, for
 * the audit; it is missing where the person took the step of their own accord.
 */
export const openConversationSubjectRequestSchema = conversationSubjectSchema.extend({
  toolCallId: z.string().min(1).max(200).optional()
});

/**
 * The person's click on the card of an agent's `data_store.use` (STORE-USE-1): it names the
 * store and the agent's call it confirms.
 */
export const addConversationDataStoreRequestSchema = z.object({
  store: z.string().min(1).max(120),
  toolCallId: z.string().min(1).max(200)
});

/** A Data Store added to a conversation for reading: its read tools reach the next run. */
export const conversationDataStoreAddedSchema = z.object({
  name: z.string(),
  title: z.string(),
  added: z.boolean(),
  readTools: z.array(z.string())
});

export const renameConversationRequestSchema = z.object({
  title: z.string().trim().min(1).max(CONVERSATION_TITLE_MAX_CHARS)
});

/** How a call waits: for its own person's confirmation, or for another person's approval. */
export const toolDecisionModeSchema = z.enum(TOOL_DECISION_MODES);

export const agentRunStatusSchema = z.enum(AGENT_RUN_STATUSES);

export const agentRunErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  category: z.enum(AGENT_RUN_FAILURE_CATEGORIES),
  /** The tool a run waited on when it was ended for standing still: its name only. */
  tool: z.string().optional(),
  /**
   * The usage limit that refused the run's model call: its window, what it counts and whose
   * counter it is. A value this contract does not know is left out, so the reader says that
   * a limit was reached without naming it.
   */
  usageLimit: z
    .object({
      period: z.enum(MODEL_USAGE_LIMIT_PERIODS),
      metric: z.enum(MODEL_USAGE_LIMIT_METRICS),
      scope: z.enum(MODEL_USAGE_LIMIT_SCOPES)
    })
    .optional()
    .catch(undefined)
});

export const agentRuntimeEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("follow_up_changed"),
    runId: z.string(),
    sequence: z.number().int().positive(),
    createdAt: timestampSchema,
    followUp: z.lazy(() => conversationFollowUpSchema)
  }),
  z.object({
    type: z.literal("message_delta"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    delta: z.string()
  }),
  // A reply held until its check ends, released or withheld (GR-5; in the contract from GR-4).
  // A held reply shows a waiting state; a withheld one shows the reason, and its deltas are
  // never stored or streamed.
  z.object({
    type: z.literal("message_held"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema
  }),
  z.object({
    type: z.literal("message_released"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema
  }),
  z.object({
    type: z.literal("message_withheld"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    guardrailId: z.string(),
    reason: z.string()
  }),
  z.object({
    type: z.literal("reasoning_delta"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    id: z.string(),
    delta: z.string()
  }),
  z.object({
    type: z.literal("message_completed"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    message: z.object({
      id: z.string(),
      role: z.literal("assistant"),
      text: z.string(),
      metadata: z.record(z.string(), z.unknown()).optional()
    })
  }),
  z.object({
    type: z.literal("user_message_steered"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    followUpId: z.string(),
    message: z.object({
      id: z.string(),
      role: z.literal("user"),
      text: z.string(),
      createdAt: timestampSchema,
      metadata: z.record(z.string(), z.unknown()).optional()
    })
  }),
  z.object({
    type: z.literal("tool_call_preparing"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    toolCallId: z.string(),
    toolName: z.string()
  }),
  z.object({
    type: z.literal("tool_call_preparation_cancelled"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    toolCallId: z.string()
  }),
  z.object({
    type: z.literal("tool_call_started"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    toolCallId: z.string(),
    toolName: z.string(),
    input: z.unknown()
  }),
  z.object({
    type: z.literal("tool_decision_requested"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    toolCallId: z.string(),
    toolName: z.string(),
    operationRunId: z.string(),
    operationId: z.string(),
    mode: toolDecisionModeSchema,
    /** Human target title supplied by the operation, separate from the executable input. */
    targetTitle: z.string().optional(),
    /** The frozen input as the person is shown it. */
    inputPreview: z.unknown(),
    /**
     * What the operation's own simulation of the call answered, where it has one: `mail.send`
     * the mail as it would go out, rendered, with its sender and recipients. Shown, never run.
     */
    simulation: z.unknown().optional(),
    /**
     * The card offers "Always allow": the admin permits it for the operation, and once the
     * person sets it nothing else holds the call (OP-6).
     */
    alwaysAllow: z.literal(true).optional(),
    /**
     * Why the card offers no "Always allow" where only the personal-data floor holds the call:
     * the chat holds data of the person's own Connections and the target is one others see.
     */
    alwaysAllowWithheld: z.literal("personal_data").optional(),
    /** The guardrails that warned on the call, or will ask for an approval after it (GR-3). */
    guardrails: z.array(guardrailAnswerRefSchema).optional(),
    expiresAt: timestampSchema
  }),
  z.object({
    type: z.literal("tool_decision_recorded"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    toolCallId: z.string(),
    operationRunId: z.string(),
    outcome: z.enum(TOOL_DECISION_OUTCOMES),
    /** The id of the person who decided, where a person did. */
    decidedBy: z.string().optional(),
    /** The reason a person gave for a decline. */
    reason: z.string().optional()
  }),
  z.object({
    type: z.literal("subagent_started"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    toolCallId: z.string(),
    /** The subagent's run; the event's own `runId` is the parent's. */
    subagentRunId: z.string(),
    threadId: z.string(),
    agent: z.string(),
    description: z.string()
  }),
  z.object({
    type: z.literal("tool_call_completed"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    toolCallId: z.string(),
    toolName: z.string(),
    result: z.unknown(),
    modelOutput: z.string(),
    projectionNotice: z.record(z.string(), z.unknown()).optional()
  }),
  z.object({
    type: z.literal("tool_call_failed"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    toolCallId: z.string(),
    toolName: z.string(),
    result: z.unknown(),
    modelOutput: z.string(),
    projectionNotice: z.record(z.string(), z.unknown()).optional()
  }),
  z.object({
    type: z.literal("run_completed"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema
  }),
  z.object({
    type: z.literal("run_cancelled"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    reason: z.string().optional()
  }),
  z.object({
    type: z.literal("run_failed"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    error: agentRunErrorSchema
  }),
  // In place of an event of a run's private part, for everyone but its sender in their own
  // session (SPC-3): the part is there, and nothing of it.
  z.object({
    type: z.literal("private_part"),
    runId: z.string(),
    sequence: z.number(),
    createdAt: timestampSchema,
    partId: z.string()
  })
]);

export const agentRunSchema = z.object({
  id: z.string(),
  clientInstanceId: z.string(),
  conversationId: z.string(),
  ownerUserId: z.string(),
  inputMessageId: z.string(),
  agentName: z.string(),
  status: agentRunStatusSchema,
  idempotencyKey: z.string().optional(),
  startedAt: timestampSchema,
  updatedAt: timestampSchema,
  completedAt: timestampSchema.optional(),
  cancelledAt: timestampSchema.optional(),
  failedAt: timestampSchema.optional(),
  lastSequence: z.number().int().nonnegative(),
  error: agentRunErrorSchema.optional(),
  correlationId: z.string(),
  leaseOwner: z.string().optional(),
  leaseExpiresAt: timestampSchema.optional(),
  heartbeatAt: timestampSchema.optional()
});

export const activeRunSummarySchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  /** Who asked and which request it answers; absent on older snapshots. */
  ownerUserId: z.string().optional(),
  inputMessageId: z.string().optional(),
  agentName: z.string(),
  status: agentRunStatusSchema,
  startedAt: timestampSchema,
  updatedAt: timestampSchema,
  lastSequence: z.number().int().nonnegative()
});

/** The person's own sign-in a failed call of a personal Connection needs (CHAT-CONN-2b). */
const toolConnectionSignInRequestSchema = z.object({
  connection: z.object({
    name: z.string(),
    title: z.string(),
    service: z.string().optional(),
    catalogue: z.object({ entry: z.string(), part: z.string() }).optional()
  }),
  state: z.enum(CONNECTION_SIGN_IN_NEEDS),
  /** The agent whose call was refused: the person's word that they connected goes to it. */
  agentName: z.string().optional()
});

/** On a `run_agent` call that started its subagent: the subagent, for its card. */
const toolCallSubagentSchema = z.object({
  runId: z.string(),
  threadId: z.string(),
  agent: z.string(),
  description: z.string()
});

/** While a call waits for a decision: what the person is asked to decide. */
const toolCallDecisionSchema = z.object({
  operationRunId: z.string(),
  operationId: z.string(),
  mode: toolDecisionModeSchema,
  targetTitle: z.string().optional(),
  inputPreview: z.unknown(),
  /** What the operation's own simulation answered, such as the mail `mail.send` would send. */
  simulation: z.unknown().optional(),
  /** The person may answer "Always allow": the admin permits it and nothing else holds the call. */
  alwaysAllow: z.literal(true).optional(),
  /** Why "Always allow" is not offered, where the card says it. */
  alwaysAllowWithheld: z.literal("personal_data").optional(),
  /** The guardrails that warned on the call, or will ask for an approval after it (GR-3). */
  guardrails: z.array(guardrailAnswerRefSchema).optional(),
  expiresAt: timestampSchema
});

const agentRunProjectionToolCallStateSchema = z.enum(TOOL_CALL_STATES);

export const agentRunProjectionPartSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string()
  }),
  z.object({
    type: z.literal("reasoning"),
    id: z.string(),
    text: z.string(),
    open: z.boolean()
  }),
  z.object({
    /** A message the run's person steered into it, where the run took it in (FU-2). */
    type: z.literal("user_message"),
    messageId: z.string(),
    text: z.string(),
    createdAt: timestampSchema
  }),
  z.object({
    type: z.literal("tool_call"),
    toolCallId: z.string(),
    toolName: z.string(),
    input: z.unknown().optional(),
    state: agentRunProjectionToolCallStateSchema,
    output: z.unknown().optional(),
    errorText: z.string().optional(),
    errorReason: z.literal("subject_conversation_shared").optional(),
    connect: toolConnectionSignInRequestSchema.optional(),
    /** The guardrail that refused the call, for its answer on the card (GR-3). */
    guardrail: guardrailAnswerRefSchema.optional(),
    decision: toolCallDecisionSchema.optional(),
    subagent: toolCallSubagentSchema.optional()
  })
]);

export const agentRunProjectionSchema = z.object({
  runId: z.string(),
  /** Who asked and which request it answers; absent on older snapshots. */
  ownerUserId: z.string().optional(),
  inputMessageId: z.string().optional(),
  lastSequence: z.number().int().nonnegative(),
  status: agentRunStatusSchema,
  durationMs: z.number().int().nonnegative().optional(),
  parts: z.array(agentRunProjectionPartSchema).default([]),
  text: z.string(),
  /** A held reply waits for its check; a withheld one names the guardrail and its reason. */
  hold: z
    .discriminatedUnion("state", [
      z.object({ state: z.literal("held") }),
      z.object({ state: z.literal("withheld"), guardrailId: z.string(), reason: z.string() })
    ])
    .optional(),
  /**
   * The run's private part (SPC-3), from `fromPart`, the index in `parts` where it begins: its
   * sender, in their own session, reads the parts from there; everyone else gets no parts of it.
   */
  privatePart: z.object({ id: z.string(), fromPart: z.number().int().nonnegative() }).optional(),
  reasoning: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      open: z.boolean()
    })
  ),
  preparingTool: z
    .object({
      toolCallId: z.string(),
      toolName: z.string()
    })
    .optional(),
  activeToolCalls: z.array(
    z.object({
      toolCallId: z.string(),
      toolName: z.string(),
      input: z.unknown().optional(),
      state: agentRunProjectionToolCallStateSchema,
      output: z.unknown().optional(),
      errorText: z.string().optional(),
      errorReason: z.literal("subject_conversation_shared").optional(),
      connect: toolConnectionSignInRequestSchema.optional(),
      guardrail: guardrailAnswerRefSchema.optional(),
      decision: toolCallDecisionSchema.optional(),
      subagent: toolCallSubagentSchema.optional()
    })
  ),
  error: agentRunErrorSchema.optional()
});

export const runObservationSchema = z.object({
  clientInstanceId: z.string(),
  runId: z.string(),
  conversationId: z.string(),
  ownerUserId: z.string(),
  sequence: z.number().int().positive(),
  type: z.string(),
  payload: agentRuntimeEventSchema,
  createdAt: timestampSchema
});

const knownEventTypes: ReadonlySet<string> = new Set(
  agentRuntimeEventSchema.options.map((option) => option.shape.type.value)
);

/**
 * An observation of an event type this release does not know, which a newer server may send.
 * A client passes it over and keeps its sequence as its position.
 */
export const unknownRunObservationSchema = z.object({
  runId: z.string(),
  conversationId: z.string(),
  sequence: z.number().int().positive(),
  payload: z.object({ type: z.string().refine((type) => !knownEventTypes.has(type)) })
});

/** A subagent of a chat conversation's runs, for the Resources panel and its thread view. */
export const subagentSummarySchema = z.object({
  runId: z.string(),
  threadId: z.string(),
  parentRunId: z.string(),
  toolCallId: z.string(),
  agentName: z.string(),
  /** The agent's display name in the reader's locale; its name for an agent that is gone. */
  agentDisplayName: z.string().optional(),
  /** The model the subagent runs on: its id, and the label release config gives it. */
  model: z.object({ model: z.string(), label: z.string().optional() }).optional(),
  description: z.string(),
  status: agentRunStatusSchema,
  startedAt: timestampSchema,
  endedAt: timestampSchema.optional(),
  /** The tool calls it has started so far, outside a private part: the actions its row counts. */
  actionCount: z.number().int().nonnegative()
});

export const subagentListSchema = z.object({ items: z.array(subagentSummarySchema) });

export const conversationFollowUpSchema = z.object({
  id: z.string(),
  clientInstanceId: z.string(),
  conversationId: z.string(),
  authorUserId: z.string(),
  /** Read when shown, of an active author with current access; never stored in run events. */
  authorDisplayLabel: z.string().optional(),
  text: z.string(),
  mode: z.enum(FOLLOW_UP_MODES),
  status: z.enum(FOLLOW_UP_STATUSES),
  position: z.number().int().positive(),
  agentName: z.string(),
  modelBindingId: z.string().optional(),
  reasoningEffort: reasoningEffortSchema.optional(),
  idempotencyKey: z.string().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  dispatchedRunId: z.string().optional(),
  /** The files the pending message carries; they go with it when it starts. */
  attachments: z
    .array(
      z.object({
        fileId: z.string(),
        filename: z.string(),
        mimeType: z.string().optional(),
        byteSize: z.number().int().nonnegative()
      })
    )
    .optional()
});

export const queuedConversationRunResponseSchema = z.object({
  followUp: conversationFollowUpSchema,
  /** What the guardrails on chat input warned about or could not check (GR-4). */
  chatInput: chatInputCheckSchema.optional()
});

export const startConversationRunRequestSchema = z.object({
  followUp: z
    .enum(FOLLOW_UP_MODES)
    .optional()
    .describe(
      "What happens when this conversation has an active run. `queue` sends the message as the next turn. `steer` hands it to the running turn at its next step when the run is the caller's own under the same credential and the message has no attachments, and queues it otherwise. Without this option, an active run still returns CONFLICT."
    ),
  idempotencyKey: z.string().min(1),
  agentName: z.string().min(1).optional(),
  modelBindingId: z.string().min(1).optional(),
  reasoningEffort: reasoningEffortSchema.optional(),
  locale: localeCodeSchema.optional(),
  message: z.object({
    text: z
      .string()
      .describe(
        "The message. It may be empty when the conversation's ready draft attachments go with it; a message with neither text nor attachments is refused."
      )
  }),
  acceptGuardrailWarnings: z
    .literal(true)
    .optional()
    .describe(
      "Send the message although a guardrail on chat input warns about it, after the person saw the warning. Without it a warning answers CONFLICT with the reason `chat_input_warning` and nothing is stored. A block is never overridden."
    ),
  retryRunId: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Try this failed run again instead of sending a message. The new run answers the message the failed run answered, with its attachments, agent, model and effort, and no message is stored: `message`, `agentName`, `modelBindingId`, `reasoningEffort` and `followUp` are not read. Only the caller's own run that the conversation ended on is tried again; any other answers CONFLICT with the reason `run_not_retryable`, so a repeated request starts no second run."
    )
});

export const startConversationRunResponseSchema = z.object({
  conversation: conversationSchema,
  userMessage: messageSchema,
  run: agentRunSchema,
  thread: z.lazy(() => conversationThreadSnapshotSchema),
  eventsUrl: z.string(),
  /** What the guardrails on chat input warned about or could not check (GR-4). */
  chatInput: chatInputCheckSchema.optional()
});

export const createConversationRunRequestSchema = startConversationRunRequestSchema.extend({
  conversation: createConversationRequestSchema.optional()
});

// A decision on a waiting call is `operations.decide`, keyed by the call's Operation Run.
export const runCommandSchema = z.object({
  type: z.literal("continue")
});

export const runCommandRequestSchema = z.object({
  command: runCommandSchema
});

export const runCommandResponseSchema = z.object({
  run: agentRunSchema
});

export const conversationListItemSchema = conversationSchema.extend({
  latestMessageAt: timestampSchema.optional(),
  activeRun: activeRunSummarySchema.optional(),
  unread: z.boolean().optional(),
  lastViewedAt: timestampSchema.optional()
});

/**
 * A chat shared with the caller from a workspace they are no member of (CHAT-SHARE-6b), with
 * that workspace's name: the one thing of the workspace they see.
 */
export const sharedFromOutsideListItemSchema = conversationListItemSchema.extend({
  workspaceName: z.string()
});

export const conversationUserStateSchema = z.object({
  clientInstanceId: z.string(),
  conversationId: z.string(),
  userId: z.string(),
  lastViewedAt: timestampSchema.optional(),
  lastReadMessageId: z.string().optional(),
  lastReadRunId: z.string().optional(),
  lastReadRunSequence: z.number().int().nonnegative().optional(),
  updatedAt: timestampSchema
});

export const conversationThreadSnapshotSchema = z.object({
  /** Effective root mark. Missing means unknown and must disable scripted file previews. */
  personalData: z.boolean().optional(),
  followUps: z.array(conversationFollowUpSchema).optional(),
  conversation: conversationSchema,
  messages: z.array(messageSchema),
  completedRunProjections: z.record(z.string(), agentRunProjectionSchema).optional(),
  /**
   * The private parts of the conversation's runs, oldest first (SPC-3): whose they are and what
   * became of them. Their content is in `messages` and the projections only for their sender.
   */
  privateParts: z.array(privatePartSchema).optional(),
  activeRun: z
    .object({
      run: activeRunSummarySchema,
      projection: agentRunProjectionSchema
    })
    .optional(),
  /** The agent of the conversation's latest run: the agent it is held with. Absent before the first run. */
  agentName: z.string().optional(),
  /**
   * The agent of each run the conversation held, oldest first, by the message that started the
   * run: where another agent answers from that message on, the history says so (T30).
   */
  runAgents: z
    .array(
      z.object({
        inputMessageId: z.string(),
        agentName: z.string()
      })
    )
    .optional(),
  /**
   * What the conversation's latest run was asked to use. Absent before the first run; a run that
   * followed the configured defaults leaves both fields out.
   */
  modelSelection: z
    .object({
      modelBindingId: z.string().min(1).optional(),
      reasoningEffort: reasoningEffortSchema.optional()
    })
    .optional(),
  userState: conversationUserStateSchema,
  serverTime: timestampSchema
});

export const cancelRunRequestSchema = z
  .object({
    reason: z.string().min(1).optional()
  })
  .optional()
  .default({});

export const cancelRunResponseSchema = z.object({
  run: agentRunSchema
});

export type Conversation = z.infer<typeof conversationSchema>;
export type ConversationVisibility = z.infer<typeof conversationVisibilitySchema>;
export type ConversationListItem = z.infer<typeof conversationListItemSchema>;
export type SharedFromOutsideListItem = z.infer<typeof sharedFromOutsideListItemSchema>;
export type RenameConversationRequest = z.infer<typeof renameConversationRequestSchema>;
export type OpenConversationSubjectRequest = z.infer<typeof openConversationSubjectRequestSchema>;
export type AddConversationDataStoreRequest = z.infer<typeof addConversationDataStoreRequestSchema>;
export type ConversationDataStoreAdded = z.infer<typeof conversationDataStoreAddedSchema>;
export type Message = z.infer<typeof messageSchema>;
export type MessageMetadata = z.infer<typeof messageMetadataSchema>;
export type ConversationResourceBase = z.infer<typeof conversationResourceBaseSchema>;
export type ConversationResourceListItem = z.infer<typeof conversationResourceListItemSchema>;
export type ConversationResourceListResponse = z.infer<
  typeof conversationResourceListResponseSchema
>;
export type AgentRuntimeMessageMetadata = z.infer<typeof agentRuntimeMessageMetadataSchema>;
export type UserMessageMetadata = z.infer<typeof userMessageMetadataSchema>;
export type AssistantToolCallsMessageMetadata = z.infer<
  typeof assistantToolCallsMessageMetadataSchema
>;
export type AssistantFinalMessageMetadata = z.infer<typeof assistantFinalMessageMetadataSchema>;
export type ToolResultMessageMetadata = z.infer<typeof toolResultMessageMetadataSchema>;
export type AgentRuntimeEvent = z.infer<typeof agentRuntimeEventSchema>;
export type AgentRun = z.infer<typeof agentRunSchema>;
export type ActiveRunSummary = z.infer<typeof activeRunSummarySchema>;
export type AgentRunProjection = z.infer<typeof agentRunProjectionSchema>;
export type RunObservation = z.infer<typeof runObservationSchema>;
export type StartConversationRunRequest = z.infer<typeof startConversationRunRequestSchema>;
export type StartConversationRunResponse = z.infer<typeof startConversationRunResponseSchema>;
export type CreateConversationRunRequest = z.infer<typeof createConversationRunRequestSchema>;
export type RunCommand = z.infer<typeof runCommandSchema>;
export type RunCommandRequest = z.infer<typeof runCommandRequestSchema>;
export type RunCommandResponse = z.infer<typeof runCommandResponseSchema>;
export type ConversationUserState = z.infer<typeof conversationUserStateSchema>;
export type ConversationFollowUp = z.infer<typeof conversationFollowUpSchema>;
/** What a message sent while a run goes does: wait as the next turn, or steer the run. */
export type FollowUpMode = (typeof FOLLOW_UP_MODES)[number];
export type SubagentSummary = z.infer<typeof subagentSummarySchema>;

export type ConversationThreadSnapshot = z.infer<typeof conversationThreadSnapshotSchema>;
export type CancelRunRequest = z.infer<typeof cancelRunRequestSchema>;
export type CancelRunResponse = z.infer<typeof cancelRunResponseSchema>;

/**
 * Where a recording from the composer is spoken (STT-1): the chat, the project or the
 * workspace the composer belongs to, each optional. The server reads the words it sends with
 * the recording from them; the language defaults to the person's interface locale.
 */
export const transcriptionQuerySchema = z.object({
  language: z
    .string()
    .regex(/^[a-z]{2,3}$/u)
    .optional(),
  conversationId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  workspaceId: z.string().min(1).optional()
});

/** The text of a recording, to be added to the input; nothing of it is stored. */
export const transcriptionResponseSchema = z.object({
  text: z.string(),
  durationSeconds: z.number().nonnegative()
});
