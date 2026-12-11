import { z } from "zod";
import {
  executionProfileInputSchema,
  executionProfileReleaseSchema,
  executionProfileSchema
} from "../execution-profiles";
import { defineRegisteredOperation, json } from "./define-operation";

// Execution profiles (agent-workspace.md, Execution profiles). Instance admins hold
// `execution_profiles.manage`; the module `agentWorkspaces` switches all four. The screen, the
// CLI and any client share them, and every change is the audit event
// `execution_profile.updated` with the name and the hosts.

export const executionProfileOperations = {
  "execution_profiles.list": defineRegisteredOperation({
    id: "execution_profiles.list",
    method: "GET",
    path: "/api/v1/instance/execution-profiles",
    summary:
      "List the execution profiles of agent step boxes: the release's `standard` and those of the instance, each with the hosts its boxes reach",
    tag: "Governance",
    auth: "user",
    scope: "governance:read",
    requires: ["execution_profiles.manage"],
    effect: "reading",
    response: json(
      z.object({
        items: z.array(executionProfileSchema),
        /** What the release decides about a profile an admin writes. */
        release: executionProfileReleaseSchema.optional()
      })
    ),
    errors: [],
    rateClass: "read"
  }),
  "execution_profiles.get": defineRegisteredOperation({
    id: "execution_profiles.get",
    method: "GET",
    path: "/api/v1/instance/execution-profiles/:name",
    summary: "Read one execution profile with the hosts its boxes reach",
    tag: "Governance",
    auth: "user",
    scope: "governance:read",
    requires: ["execution_profiles.manage"],
    effect: "reading",
    response: json(executionProfileSchema),
    errors: ["NOT_FOUND"],
    rateClass: "read"
  }),
  "execution_profiles.put": defineRegisteredOperation({
    id: "execution_profiles.put",
    method: "PUT",
    path: "/api/v1/instance/execution-profiles/:name",
    summary:
      "Add or replace an execution profile: an image of the release by key, limits at or under the release's, network `none` or an allowlist of host names and ports, and package mirrors. `standard` is the release's and is not replaced.",
    tag: "Governance",
    auth: "user",
    scope: "governance:write",
    requires: ["execution_profiles.manage"],
    effect: "changing",
    body: executionProfileInputSchema,
    response: json(executionProfileSchema),
    errors: [],
    rateClass: "write"
  }),
  "execution_profiles.delete": defineRegisteredOperation({
    id: "execution_profiles.delete",
    method: "DELETE",
    path: "/api/v1/instance/execution-profiles/:name",
    summary:
      "Remove an execution profile of the instance. A step that names it fails at its next box start until it is added again.",
    tag: "Governance",
    auth: "user",
    scope: "governance:write",
    requires: ["execution_profiles.manage"],
    effect: "changing",
    response: json(executionProfileSchema),
    errors: ["NOT_FOUND"],
    rateClass: "write"
  })
} as const;
