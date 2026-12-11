import { z } from "zod";
import { timestampSchema } from "./shared";

// Usage cost corrections (ADR-0035): a signed amount a superadmin adds to one UTC month's
// billable total, in micros of the Customer Rate Card's currency. They change no usage event
// and count against no spend limit. The customer reads the amount, the month, the reason and
// when it was added, never who added it.

/** The most one correction may be: a billion in the currency, safe as micros. */
const MAX_CORRECTION_MICROS = 1_000_000_000_000_000;
/** The longest reason, in characters. */
export const USAGE_COST_CORRECTION_REASON_MAX = 500;

/** A UTC calendar month, `YYYY-MM`. */
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/u, "A month is YYYY-MM");

export const usageCostCorrectionSchema = z.object({
  id: z.string(),
  month: z.string(),
  /** Signed: below zero lowers the month's billable total. */
  amountMicros: z.number().int(),
  currency: z.string(),
  /** Why, in the words the customer reads. */
  reason: z.string(),
  createdAt: timestampSchema
});

export const addUsageCostCorrectionRequestSchema = z.object({
  /** The UTC month it corrects, `YYYY-MM`: the current one or an earlier one. */
  month: monthSchema,
  /** Signed micros of the Customer Rate Card's currency; never 0. */
  amountMicros: z
    .number()
    .int()
    .min(-MAX_CORRECTION_MICROS)
    .max(MAX_CORRECTION_MICROS)
    .refine((amount) => amount !== 0, "A correction of 0 corrects nothing"),
  reason: z.string().trim().min(1).max(USAGE_COST_CORRECTION_REASON_MAX)
});

export type UsageCostCorrection = z.infer<typeof usageCostCorrectionSchema>;
export type AddUsageCostCorrectionRequest = z.input<typeof addUsageCostCorrectionRequestSchema>;
