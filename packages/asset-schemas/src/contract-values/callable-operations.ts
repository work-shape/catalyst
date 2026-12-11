import type { OperationOriginKind } from "./operation-runs";
import type { WorkflowStepSourceKind } from "./workflows";

export type OperationEffect = (typeof OPERATION_EFFECTS)[number];

/**
 * The longest `Idempotency-Key` a caller may send, in characters. It protects the index the
 * key is looked up in. A longer key is refused with VALIDATION_FAILED naming this limit.
 */
export const IDEMPOTENCY_KEY_MAX_LENGTH = 255;

export const POLICY_VALUES = ["allow", "confirm", "approval", "deny"] as const;
export type PolicyValue = (typeof POLICY_VALUES)[number];

export const OPERATION_EFFECTS = ["reading", "changing"] as const;

export const OPERATION_TARGETS = ["live", "test", "dry_run"] as const;
export type OperationTarget = (typeof OPERATION_TARGETS)[number];

/** The test target of an asset a call of a draft reaches (ADR-0031): there, or made by a change. */
export const DRAFT_TEST_TARGETS = ["present", "made_on_change"] as const;

/** How a changing call a publish makes live differs from the live revision (DT-1b). */
export const PUBLISH_CHANGE_KINDS = ["new", "changed"] as const;

export const OPERATION_CONFIRMATION_DECISIONS = ["confirm", "decline"] as const;
/** A person's own value for an operation (OP-6): Always allow, Ask me, Never. */
export const PERSON_POLICY_SETTINGS = ["always_allow", "ask", "never"] as const;
/** How far a changing operation reaches. One that declares none counts as `irreversible`. */
export const OPERATION_CHANGE_CLASSES = ["reversible", "irreversible", "outward"] as const;

/**
 * What an operation a step may call belongs to (`operations.list_callable`, WF-EDIT-3). `other`
 * is an operation of the release.
 */
export const OPERATION_SOURCE_KINDS = [
  "connection",
  "data_store",
  "knowledge_base",
  "workflow",
  "other"
] as const satisfies readonly WorkflowStepSourceKind[];
export type OperationSourceKind = (typeof OPERATION_SOURCE_KINDS)[number];

export const READING_POLICY_VALUES = ["allow", "deny"] as const satisfies readonly PolicyValue[];

/** Who locked "Always allow": the release config, which no screen lifts, or an instance admin. */
export const ALWAYS_ALLOW_LOCK_SOURCES = ["release", "instance"] as const;

export const CONNECTION_OPERATION_POLICIES = [
  "deny",
  "approval"
] as const satisfies readonly PolicyValue[];
export type ConnectionOperationPolicy = (typeof CONNECTION_OPERATION_POLICIES)[number];

export const OPERATIONS_AUDIENCES = [
  "workflow",
  "app"
] as const satisfies readonly OperationOriginKind[];
