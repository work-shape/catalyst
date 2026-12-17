import { z } from "zod";
import { timestampSchema } from "./shared";

// Execution profiles (agent-workspace.md, Execution profiles): what an instance admin controls
// about the box of an agent step. The release ships `standard`, without network. The shapes
// here are the contract; the host grammar, the release's images and its ceilings are checked
// where a profile is written.

/** A profile's name: lower case, a letter first, as an agent step's `profile:` names it. */
export const executionProfileNameSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,62}$/u, "a lower-case name such as 'python-packages'");

/** Where a box may connect: an exact host name or one leading `*.` label, and a port. */
export const executionProfileEgressRuleSchema = z.strictObject({
  host: z.string().min(1).max(256),
  port: z.number().int().min(1).max(65_535).default(443)
});

/** The limits of a profile's boxes. Each left out is the release's; none may be above it. */
export const executionProfileLimitsSchema = z.strictObject({
  cpu: z.number().positive().optional(),
  memoryBytes: z.number().int().positive().optional(),
  pids: z.number().int().positive().optional(),
  diskBytes: z.number().int().positive().optional(),
  commandTimeoutSeconds: z.number().int().positive().optional(),
  lifetimeSeconds: z.number().int().positive().optional(),
  idleTimeoutSeconds: z.number().int().positive().optional()
});

/**
 * The rules a box reaches through its egress proxy. A rule per host the box may name: the
 * sidecar takes them as start arguments, which bounds how many fit.
 */
export const executionProfileNetworkSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("none") }),
  z.strictObject({
    mode: z.literal("allowlist"),
    allow: z.array(executionProfileEgressRuleSchema).max(256).default([])
  })
]);

/** Registry mirrors, each an `https` address without a user or password. */
export const executionProfilePackagesSchema = z.strictObject({
  pypi: z.string().max(2048).optional(),
  npm: z.string().max(2048).optional()
});

/** What an admin writes of a profile. */
export const executionProfileInputSchema = z.strictObject({
  description: z.string().max(500).optional(),
  image: z.string().min(1).max(64).default("runner"),
  limits: executionProfileLimitsSchema.default({}),
  network: executionProfileNetworkSchema.default({ mode: "none" }),
  packages: executionProfilePackagesSchema.default({})
});

export const executionProfileSchema = z.object({
  name: executionProfileNameSchema,
  description: z.string().optional(),
  image: z.string(),
  limits: executionProfileLimitsSchema,
  network: executionProfileNetworkSchema,
  packages: executionProfilePackagesSchema,
  /** `standard`, which the release ships and nobody changes or deletes. */
  fromRelease: z.boolean(),
  revision: z.number().int(),
  /** Every `host:port` a box of the profile reaches: the rules and the mirrors' hosts. */
  hosts: z.array(z.string()),
  /** Set where boxes with network run without the sandboxed runtime: a development machine. */
  warning: z.string().optional(),
  updatedAt: timestampSchema.optional()
});

/**
 * What the release decides about every profile of the instance, for whoever writes one: the
 * images by key, and what holds for a profile with network. Each image has its own limits.
 * Older servers return just the limits of the standard profile in the list.
 */
export const executionProfileReleaseSchema = z.object({
  images: z.array(z.string()),
  imageCeilings: z.record(z.string(), executionProfileLimitsSchema).optional(),
  /** Boxes with network run without the sandboxed runtime: a development machine's setting. */
  networkWithoutSandboxedRuntime: z.boolean(),
  /** Why no profile of this instance may have network, where none may. */
  networkRefusal: z.enum(["separate_host_required"]).optional()
});

export type ExecutionProfileInput = z.input<typeof executionProfileInputSchema>;
export type ExecutionProfileView = z.infer<typeof executionProfileSchema>;
export type ExecutionProfileReleaseView = z.infer<typeof executionProfileReleaseSchema>;
