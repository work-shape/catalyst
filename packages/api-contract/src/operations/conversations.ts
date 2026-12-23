import { listQuerySchema } from "../shared";
import { z } from "zod";
import {
  addConversationDataStoreRequestSchema,
  addConversationPersonRequestSchema,
  conversationPersonRemovedSchema,
  conversationRecordRefSchema,
  conversationShareCandidatesSchema,
  conversationReaderOfferSchema,
  shareCandidatesQuerySchema,
  conversationDataStoreAddedSchema,
  queuedConversationRunResponseSchema,
  conversationFollowUpSchema,
  cancelRunRequestSchema,
  cancelRunResponseSchema,
  conversationListItemSchema,
  conversationResourceListItemSchema,
  conversationSchema,
  conversationThreadSnapshotSchema,
  createConversationRequestSchema,
  createConversationRunRequestSchema,
  messageSchema,
  conversationMessagesSearchQuerySchema,
  conversationMessagesSearchResultSchema,
  moveConversationRequestSchema,
  openConversationSubjectRequestSchema,
  privatePartDecisionResponseSchema,
  renameConversationRequestSchema,
  runCommandRequestSchema,
  runCommandResponseSchema,
  runObservationSchema,
  subagentListSchema,
  unknownRunObservationSchema,
  startConversationRunRequestSchema,
  transcriptionQuerySchema,
  transcriptionResponseSchema,
  startConversationRunResponseSchema,
  sharedFromOutsideListItemSchema,
  structuredDataResourceResponseSchema
} from "../conversations";
import { conversationCostSchema } from "../usage-limits";
import { defineOperation, defineRegisteredOperation, json, page, sse } from "./define-operation";

/**
 * The longest search text the conversation list takes, in characters. A title holds 120, so
 * nothing longer can match; a longer text is refused as an invalid request.
 */
const CONVERSATION_TITLE_QUERY_MAX_CHARS = 200;

export const conversationOperations = {
  "conversations.list": defineOperation({
    id: "conversations.list",
    method: "GET",
    path: "/api/v1/conversations",
    summary: "List the caller's conversations in a workspace",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    query: listQuerySchema.extend({
      collaborationWorkspaceId: z.string().optional(),
      /** Keeps the conversations whose title contains this text, without regard to case. */
      query: z.string().trim().min(1).max(CONVERSATION_TITLE_QUERY_MAX_CHARS).optional(),
      /** Supply all three fields to list the caller's chats about one record. */
      recordModule: conversationRecordRefSchema.shape.module.optional(),
      recordType: conversationRecordRefSchema.shape.type.optional(),
      recordId: conversationRecordRefSchema.shape.id.optional(),
      /** Keeps the conversations of this project of the workspace (PRJ-1). */
      projectId: z.string().min(1).optional()
    }),
    response: page(conversationListItemSchema, ["updatedAt", "id"], true),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.shared_from_outside.list": defineOperation({
    id: "conversations.shared_from_outside.list",
    method: "GET",
    path: "/api/v1/conversations/shared-from-outside",
    summary: "List the chats shared with the caller from workspaces they are no member of",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    query: listQuerySchema.extend({
      /** Keeps the chats whose title contains this text, without regard to case. */
      query: z.string().trim().min(1).max(CONVERSATION_TITLE_QUERY_MAX_CHARS).optional()
    }),
    response: page(sharedFromOutsideListItemSchema, ["updatedAt", "id"], true),
    errors: [],
    rateClass: "read"
  }),
  "conversations.create": defineOperation({
    id: "conversations.create",
    method: "POST",
    path: "/api/v1/conversations",
    summary: "Create an empty conversation",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    // A personal key that names `conversation.start` reaches it (RUN-OUT).
    personalKeyScope: "conversation_runs:start",
    requires: [],
    effect: "changing",
    body: createConversationRequestSchema,
    response: json(conversationSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT", "VALIDATION_FAILED"],
    rateClass: "write"
  }),
  "conversations.rename": defineOperation({
    id: "conversations.rename",
    method: "PATCH",
    path: "/api/v1/conversations/:conversationId/title",
    summary: "Rename a conversation",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    body: renameConversationRequestSchema,
    response: json(conversationSchema),
    errors: ["NOT_FOUND"],
    rateClass: "write"
  }),
  "conversations.subject.open": defineRegisteredOperation({
    id: "conversations.subject.open",
    method: "PUT",
    path: "/api/v1/conversations/:conversationId/subject",
    summary: "Make an asset what the person's own conversation is about",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    body: openConversationSubjectRequestSchema,
    response: json(conversationSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "conversations.data_stores.add": defineRegisteredOperation({
    id: "conversations.data_stores.add",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/data-stores",
    summary: "Add a Data Store to the person's conversation for reading, as its card asked",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    body: addConversationDataStoreRequestSchema,
    response: json(conversationDataStoreAddedSchema),
    errors: ["NOT_FOUND", "CONFLICT", "FORBIDDEN", "VALIDATION_FAILED"],
    rateClass: "write"
  }),
  "conversations.move": defineOperation({
    id: "conversations.move",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/move",
    summary: "Move a conversation to another workspace or visibility",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    body: moveConversationRequestSchema,
    response: json(conversationSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  // Who reads a private chat beside its creator (CHAT-SHARE). Only the person in their own
  // session changes it: never an agent tool, and a key or a delegated actor is refused by the
  // service whatever its scopes.
  "conversations.add_person": defineOperation({
    id: "conversations.add_person",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/people",
    summary:
      "Name a member of the chat's workspace to read and write in the creator's private chat",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    body: addConversationPersonRequestSchema,
    response: json(conversationSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT", "VALIDATION_FAILED"],
    rateClass: "write"
  }),
  "conversations.remove_person": defineOperation({
    id: "conversations.remove_person",
    method: "DELETE",
    path: "/api/v1/conversations/:conversationId/people/:userId",
    summary:
      "Take a named person off a private chat: its creator removes anyone, a named person leaves",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    response: json(conversationPersonRemovedSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT"],
    rateClass: "write"
  }),
  // Only the sender of a private part decides it, once, in their own session (SPC-3): never an
  // agent tool, and a key or a delegated actor is refused by the service whatever its scopes.
  "conversations.private_parts.share": defineOperation({
    id: "conversations.private_parts.share",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/private-parts/:partId/share",
    summary: "Share the answer from the caller's own data with everyone who reads the chat",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    response: json(privatePartDecisionResponseSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT"],
    rateClass: "write"
  }),
  "conversations.private_parts.discard": defineOperation({
    id: "conversations.private_parts.discard",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/private-parts/:partId/discard",
    summary: "Discard the answer from the caller's own data: its content is deleted",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    response: json(privatePartDecisionResponseSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT"],
    rateClass: "write"
  }),
  "conversations.share_candidates": defineOperation({
    id: "conversations.share_candidates",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/share-candidates",
    summary: "The people of the instance the chat's creator may name, preselected or searched",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    query: shareCandidatesQuerySchema,
    response: json(conversationShareCandidatesSchema),
    errors: ["NOT_FOUND", "FORBIDDEN", "RATE_LIMITED"],
    rateClass: "read"
  }),
  "conversations.reader_offer.get": defineOperation({
    id: "conversations.reader_offer.get",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/reader-offer",
    summary: "What the caller is offered in a chat they read: its workspace, and their agents",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    query: z.object({ locale: z.string().optional() }),
    response: json(conversationReaderOfferSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.thread.get": defineOperation({
    id: "conversations.thread.get",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/thread",
    summary: "Read a conversation with its messages and active run",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    // A personal key that names `conversation.start` reaches it (RUN-OUT).
    personalKeyScope: "conversation_runs:start",
    requires: [],
    effect: "reading",
    response: json(conversationThreadSnapshotSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.messages.list": defineOperation({
    id: "conversations.messages.list",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/messages",
    summary: "List the messages of a conversation",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    // A personal key that names `conversation.start` reaches it (RUN-OUT).
    personalKeyScope: "conversation_runs:start",
    requires: [],
    effect: "reading",
    query: listQuerySchema,
    response: page(messageSchema, ["createdAt", "id"], false),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.messages.search": defineOperation({
    id: "conversations.messages.search",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/messages/search",
    summary: "Search what the user and the agent said in a conversation",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    query: conversationMessagesSearchQuerySchema,
    response: json(conversationMessagesSearchResultSchema),
    errors: ["NOT_FOUND", "VALIDATION_FAILED", "CONFLICT"],
    rateClass: "read"
  }),
  "conversations.resources.list": defineOperation({
    id: "conversations.resources.list",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/resources",
    summary: "List the files and data a conversation produced",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    query: listQuerySchema,
    response: page(conversationResourceListItemSchema, ["updatedAt", "resourceId"], true),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.subagents.list": defineOperation({
    id: "conversations.subagents.list",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/subagents",
    summary: "List the subagents of a conversation's runs",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    response: json(subagentListSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.cost.get": defineOperation({
    id: "conversations.cost.get",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/cost",
    summary:
      "Read the settled cost of a conversation so far: the caller's own calls, or the whole chat for a holder of usage.view in a chat more people read",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    response: json(conversationCostSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.structured_data.get": defineOperation({
    id: "conversations.structured_data.get",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/structured-data/:structuredDataResourceId",
    summary: "Read one structured data resource of a conversation",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:read",
    requires: [],
    effect: "reading",
    response: json(structuredDataResourceResponseSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.runs.cancel": defineOperation({
    id: "conversations.runs.cancel",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/runs/:runId/cancel",
    summary: "Cancel an agent run",
    tag: "Conversations",
    auth: "user",
    scope: "run:cancel",
    // A personal key that names `conversation.start` reaches it (RUN-OUT).
    personalKeyScope: "conversation_runs:start",
    requires: [],
    effect: "changing",
    body: cancelRunRequestSchema,
    response: json(cancelRunResponseSchema),
    errors: ["NOT_FOUND"],
    rateClass: "write"
  }),
  "conversations.follow_ups.withdraw": defineOperation({
    id: "conversations.follow_ups.withdraw",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/follow-ups/:followUpId/withdraw",
    summary: "Withdraw your pending follow-up message",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    // Edit takes the message back with its files, which return to the composer; Remove
    // deletes them.
    body: z.object({ keepAttachments: z.boolean().optional() }),
    response: json(z.object({ followUp: conversationFollowUpSchema })),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT"],
    rateClass: "write"
  }),
  // As if it had been sent with `followUp: "steer"`: only its author, in their own run under the
  // same credential, and only without attachments. Otherwise CONFLICT, and it stays queued.
  "conversations.follow_ups.steer": defineOperation({
    id: "conversations.follow_ups.steer",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/follow-ups/:followUpId/steer",
    summary: "Hand your pending follow-up message to your running turn after its current step",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    body: z.object({}),
    response: json(z.object({ followUp: conversationFollowUpSchema })),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT"],
    rateClass: "write"
  }),
  "conversations.follow_ups.dispatch": defineOperation({
    id: "conversations.follow_ups.dispatch",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/follow-ups/dispatch",
    summary: "Send your oldest pending follow-up when the conversation is idle",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    body: z.object({}),
    response: json(z.object({})),
    errors: ["NOT_FOUND", "FORBIDDEN", "CONFLICT"],
    rateClass: "write"
  }),
  "conversations.runs.start": defineOperation({
    id: "conversations.runs.start",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/runs",
    summary: "Send a message, starting a run or queueing a follow-up, or try a failed run again",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    // A personal key that names `conversation.start` reaches it (RUN-OUT).
    personalKeyScope: "conversation_runs:start",
    requires: [],
    effect: "changing",
    body: startConversationRunRequestSchema,
    response: json(
      z.union([startConversationRunResponseSchema, queuedConversationRunResponseSchema])
    ),
    errors: ["NOT_FOUND", "CONFLICT", "GUARDRAIL_BLOCKED"],
    rateClass: "write"
  }),
  "transcriptions.create": defineOperation({
    id: "transcriptions.create",
    method: "POST",
    path: "/api/v1/transcriptions",
    summary: "Turn a recording from the composer into text, which is not stored",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    // It changes nothing: the recording and its text are not stored. The provider call is
    // metered as every model call is.
    effect: "reading",
    multipart: true,
    query: transcriptionQuerySchema,
    response: json(transcriptionResponseSchema),
    errors: ["NOT_FOUND", "TIMEOUT"],
    rateClass: "write"
  }),
  "conversations.runs.create": defineOperation({
    id: "conversations.runs.create",
    method: "POST",
    path: "/api/v1/conversations/runs",
    summary: "Create a conversation and start its first agent run",
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    // A personal key that names `conversation.start` reaches it (RUN-OUT).
    personalKeyScope: "conversation_runs:start",
    requires: [],
    effect: "changing",
    body: createConversationRunRequestSchema,
    response: json(startConversationRunResponseSchema),
    errors: ["NOT_FOUND", "CONFLICT", "GUARDRAIL_BLOCKED"],
    rateClass: "write"
  }),
  "conversations.runs.observe": defineOperation({
    id: "conversations.runs.observe",
    method: "GET",
    path: "/api/v1/conversations/:conversationId/runs/:runId/events",
    summary: "Follow the events of an agent run",
    tag: "Conversations",
    auth: "user",
    scope: "run:observe",
    // A personal key that names `conversation.start` reaches it (RUN-OUT).
    personalKeyScope: "conversation_runs:start",
    requires: [],
    effect: "reading",
    query: z.object({ after: z.string().optional() }),
    response: sse(runObservationSchema, unknownRunObservationSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "conversations.runs.command": defineOperation({
    id: "conversations.runs.command",
    method: "POST",
    path: "/api/v1/conversations/:conversationId/runs/:runId/commands",
    summary: "Continue a waiting agent run or decide its tool permission",
    tag: "Conversations",
    auth: "user",
    scope: "run:command",
    requires: [],
    effect: "changing",
    body: runCommandRequestSchema,
    response: json(runCommandResponseSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  }),
  "conversations.delete": defineOperation({
    id: "conversations.delete",
    method: "DELETE",
    path: "/api/v1/conversations/:conversationId",
    summary: "Delete a conversation",
    query: z.object({ discardEmpty: z.literal("true").optional() }),
    tag: "Conversations",
    auth: "user",
    scope: "conversation:write",
    requires: [],
    effect: "changing",
    response: json(conversationSchema),
    errors: ["NOT_FOUND", "CONFLICT"],
    rateClass: "write"
  })
} as const;
