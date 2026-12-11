export const CONVERSATION_VISIBILITIES = ["workspace", "private"] as const;
/** A conversation a person has, or the run thread of a Child Agent Run. */
export const CONVERSATION_KINDS = ["chat", "run_thread"] as const;

/** The longest title a person or their agent can give a conversation. */
export const CONVERSATION_TITLE_MAX_CHARS = 120;
export type ConversationKind = (typeof CONVERSATION_KINDS)[number];
export type ConversationVisibility = (typeof CONVERSATION_VISIBILITIES)[number];

export const CHAT_MESSAGE_ROLES = ["user", "assistant", "system", "tool"] as const;

/** The roles of what was said in a conversation, which recall searches and reads (RECALL). */
export const RECALL_ROLES = [
  "user",
  "assistant"
] as const satisfies readonly (typeof CHAT_MESSAGE_ROLES)[number][];
export type ChatMessageRole = (typeof CHAT_MESSAGE_ROLES)[number];

export const CONVERSATION_ATTACHMENT_STATUSES = [
  "queued",
  "preprocessing",
  "ready",
  "failed",
  "unsupported",
  "deleted"
] as const;
export type ConversationAttachmentStatus = (typeof CONVERSATION_ATTACHMENT_STATUSES)[number];

export const ATTACHMENT_CREATE_OUTCOMES = ["created", "already_available"] as const;

/** Queued: sent as the next turn. Steer: taken in by the author's own running turn (FU-2). */
export const FOLLOW_UP_MODES = ["queue", "steer"] as const;
/** `consumed`: a steer the running turn took in; `dispatched`: started as a turn of its own. */
export const FOLLOW_UP_STATUSES = ["pending", "dispatched", "consumed", "cancelled"] as const;
/** State of a scheduled prompt. */
export const SCHEDULED_START_STATES = ["active", "paused"] as const;

/** What became of a private part in a chat others read (SPC-3): waiting, shared or discarded. */
export const PRIVATE_PART_STATES = ["pending", "shared", "discarded"] as const;

/** What the sender of a private part decides, once (SPC-3). */
export const PRIVATE_PART_DECISIONS = ["share", "discard"] as const;
