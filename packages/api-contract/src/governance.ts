import {
  AUDIT_ACTOR_KINDS,
  AUDIT_OUTCOMES,
  AUDIT_TIERS,
  MODEL_USAGE_EVENT_STATUSES,
  MODEL_USAGE_SOURCES,
  USAGE_COST_STATUSES
} from "@work-shape/catalyst-asset-schemas";
import { z } from "zod";
import { usageSafeguardsSchema } from "./configuration";
import { auditActorSchema } from "./identity";
import { timestampSchema } from "./shared";
import { usageCostCorrectionSchema } from "./usage-corrections";

/**
 * What an audit event or activity is about, as its reader may read it (UXA-1b3): the kind, and
 * the asset's title or the person's, workspace's or role's name where the reader may read it.
 * Without `title` the interface says the kind alone; it never shows the subject's id.
 */
export const auditSubjectSchema = z.object({
  kind: z.string(),
  title: z.string().optional(),
  /** A built-in role (`user`, `admin`, `superadmin`), which the interface says in its words. */
  builtInRole: z.string().optional()
});

export const auditEventSchema = z.object({
  id: z.string(),
  clientInstanceId: z.string(),
  type: z.string(),
  status: z.string(),
  actor: auditActorSchema.optional(),
  subject: z.string().optional(),
  reason: z.string().optional(),
  correlationId: z.string(),
  createdAt: timestampSchema,
  metadata: z.record(z.string(), z.unknown()).optional(),
  /** Set on an activity's evidence: what the event is about, in what its reader may read. */
  about: auditSubjectSchema.optional()
});

export const auditActivityActorSchema = z.object({
  kind: z.enum(AUDIT_ACTOR_KINDS),
  label: z.string(),
  /** Set when an assistant or service acted on behalf of a person. */
  onBehalfOf: z.string().optional(),
  roles: z.array(z.string()).optional()
});

export const auditActivityTargetSchema = z.object({
  /** conversation, user, tool, command, workspace, document and others. */
  kind: z.string(),
  id: z.string(),
  /** The title or name its reader may read; absent where they may not read it. */
  label: z.string().optional()
});

export const auditActivitySchema = z.object({
  correlationId: z.string(),
  at: timestampSchema,
  /** The type of the event that titles the activity; the interface words it. */
  type: z.string(),
  /** What a tool says it did, such as `workspace.exec`, where a tool's event titles it. */
  action: z.string().optional(),
  tier: z.enum(AUDIT_TIERS),
  outcome: z.enum(AUDIT_OUTCOMES),
  actor: auditActivityActorSchema,
  target: auditActivityTargetSchema.optional(),
  reason: z.string().optional(),
  eventCount: z.number().int().nonnegative(),
  repeatCount: z.number().int().nonnegative(),
  evidence: z.array(auditEventSchema)
});

export const modelUsageVolumeEventSchema = z.object({
  id: z.string(),
  /**
   * Where the call stands. `pending`: it has not ended and its amounts are not known yet.
   * `settled`: it ended with the usage its provider reported. `failed`: it ended without an
   * answer. `abandoned`: it never ended as far as the instance knows.
   */
  status: z.enum(MODEL_USAGE_EVENT_STATUSES),
  clientInstanceId: z.string(),
  conversationId: z.string().optional(),
  agentRunId: z.string().optional(),
  /** The agent of the run. A call the product made for itself carries its purpose here too. */
  agentName: z.string(),
  /** What a call the product made for itself was for, such as `conversation_title`. */
  purpose: z.string().optional(),
  providerId: z.string(),
  model: z.string(),
  /** Where the provider processed the call. Absent for a provider inside the instance. */
  region: z.string().optional(),
  inputTokens: z.number(),
  cachedInputTokens: z.number().optional(),
  outputTokens: z.number(),
  totalTokens: z.number(),
  webSearchCallCount: z.number().int().nonnegative(),
  billedAsFast: z.boolean(),
  source: z.enum(MODEL_USAGE_SOURCES),
  correlationId: z.string(),
  createdAt: timestampSchema,
  /**
   * Where the call happened (LU-3): a shared workspace by its id and name, or `personal` for any
   * Personal Workspace, never whose it is. Absent where the call has no workspace.
   */
  workspace: z.object({ key: z.string(), name: z.string().optional() }).optional()
});

export const modelUsageVolumeWindowSummarySchema = z.object({
  start: timestampSchema.optional(),
  end: timestampSchema.optional(),
  modelCallCount: z.number(),
  inputTokens: z.number(),
  cachedInputTokens: z.number(),
  outputTokens: z.number(),
  totalTokens: z.number(),
  webSearchCallCount: z.number().int().nonnegative()
});

export const modelUsageBillableCostSchema = z.object({
  status: z.enum(USAGE_COST_STATUSES),
  currency: z.string().optional(),
  uncachedInputBillableCostMicros: z.number().int().nonnegative().optional(),
  cachedInputBillableCostMicros: z.number().int().nonnegative().optional(),
  outputBillableCostMicros: z.number().int().nonnegative().optional(),
  webSearchBillableCostMicros: z.number().int().nonnegative().optional(),
  billableCostMicros: z.number().int().nonnegative().optional(),
  complete: z.boolean(),
  webSearchCostVisible: z.boolean()
});

export const modelUsageBillableCostSummarySchema = modelUsageBillableCostSchema.extend({
  settledModelCallCount: z.number().int().nonnegative(),
  incompleteModelCallCount: z.number().int().nonnegative(),
  settledWebSearchCallCount: z.number().int().nonnegative(),
  incompleteWebSearchCallCount: z.number().int().nonnegative()
});

export const modelUsageEventSchema = modelUsageVolumeEventSchema.extend({
  cost: modelUsageBillableCostSchema
});

export const modelUsageWindowSummarySchema = modelUsageVolumeWindowSummarySchema.extend({
  cost: modelUsageBillableCostSummarySchema
});

export const modelUsageDailyBucketSchema = modelUsageWindowSummarySchema.extend({
  date: z.string()
});

export const modelUsageMonthlyBucketSchema = modelUsageWindowSummarySchema.extend({
  month: z.string(),
  /** The month's usage cost corrections that are not voided (ADR-0035). Absent on older servers. */
  corrections: z.array(usageCostCorrectionSchema).optional(),
  /**
   * What the month is billed: the settled cost of its events plus its corrections. Absent while
   * that cost is not whole, and on older servers.
   */
  billableTotalMicros: z.number().int().optional()
});

/** What one purpose or one agent used of one model on one day. */
export const modelUsageAttributionGroupSchema = modelUsageWindowSummarySchema.extend({
  date: z.string(),
  model: z.string(),
  providerId: z.string(),
  region: z.string().optional(),
  purpose: z.string().optional(),
  agentName: z.string().optional()
});

export const usageSpendBudgetSchema = z.object({
  /** Settled spend excluding Knowledge Base ingestion. Absent on older servers. */
  dailySpentMicros: z.number().int().nonnegative().optional(),
  monthlySpentMicros: z.number().int().nonnegative().optional(),
  currency: z.string().optional(),
  dailyLimitMicros: z.number().int().nonnegative().optional(),
  monthlyLimitMicros: z.number().int().nonnegative().optional()
});

/** What a period held, counted from existing records: no click or page view is tracked. */
export const usageActivitySchema = z.object({
  activeUsers: z.number().int().nonnegative(),
  conversations: z.number().int().nonnegative(),
  agentRuns: z.number().int().nonnegative(),
  appActionRuns: z.number().int().nonnegative(),
  workflowRuns: z.number().int().nonnegative()
});

export const usageSummarySchema = z.object({
  generatedAt: timestampSchema,
  spendBudget: usageSpendBudgetSchema,
  safeguards: usageSafeguardsSchema,
  today: modelUsageWindowSummarySchema,
  currentMonth: modelUsageWindowSummarySchema,
  allTime: modelUsageWindowSummarySchema,
  dailyUsage: z.array(modelUsageDailyBucketSchema),
  monthlyUsage: z.array(modelUsageMonthlyBucketSchema),
  /** The days of `dailyUsage`, split by model, provider, region and purpose or agent. */
  attributedUsage: z.array(modelUsageAttributionGroupSchema).optional(),
  /** What the current month held: people active, conversations and runs (LU-3). */
  activity: usageActivitySchema.optional(),
  recentEvents: z.array(modelUsageEventSchema)
});

export type AuditEvent = z.infer<typeof auditEventSchema>;
export type AuditActivity = z.infer<typeof auditActivitySchema>;
export type AuditActivityActor = z.infer<typeof auditActivityActorSchema>;
export type AuditActivityTarget = z.infer<typeof auditActivityTargetSchema>;
export type AuditSubject = z.infer<typeof auditSubjectSchema>;
export type ModelUsageVolumeEvent = z.infer<typeof modelUsageVolumeEventSchema>;
export type ModelUsageBillableCost = z.infer<typeof modelUsageBillableCostSchema>;
export type ModelUsageBillableCostSummary = z.infer<typeof modelUsageBillableCostSummarySchema>;
export type ModelUsageEvent = z.infer<typeof modelUsageEventSchema>;
export type ModelUsageDailyBucket = z.infer<typeof modelUsageDailyBucketSchema>;
export type ModelUsageMonthlyBucket = z.infer<typeof modelUsageMonthlyBucketSchema>;
export type UsageSummary = z.infer<typeof usageSummarySchema>;
export type UsageActivity = z.infer<typeof usageActivitySchema>;
export type UsageWindowSummary = z.infer<typeof modelUsageWindowSummarySchema>;
