import type { OperationEffect } from "@work-shape/catalyst-asset-schemas";
import { z } from "zod";
import { API_VERSION_PREFIX, defineOperation, json } from "./operations/define-operation";

/** The part of a module route shared by the page and the capability. */
export interface ModuleRouteContract<Input = unknown, Output = unknown> {
  readonly module: string;
  readonly path: string;
  readonly effect: OperationEffect;
  readonly input: z.ZodType<Input>;
  readonly output: z.ZodType<Output>;
}

/** Only literal segments. Neither the router nor a browser may reinterpret a module's path. */
export function moduleRoutePath({ module, path }: ModuleRouteContract): string {
  const segment = /^[a-zA-Z0-9_-]+$/u;
  if (!segment.test(module) || !path.split("/").every((part) => segment.test(part))) {
    throw new Error(`Invalid module route '${module}/${path}': expected literal path segments`);
  }
  return `${API_VERSION_PREFIX}/m/${module}/${path}`;
}

/** Built independently at both ends. A contribution controls neither admission nor transport. */
export function moduleRouteOperation<Output>(contract: ModuleRouteContract<unknown, Output>) {
  return defineOperation({
    id: `m.${contract.module}.${contract.path.replaceAll("/", ".")}`,
    method: "POST",
    path: moduleRoutePath(contract),
    summary: contract.path,
    tag: contract.module,
    auth: "user",
    scope: "collaboration_workspace:read",
    requires: [],
    effect: contract.effect,
    rateClass: contract.effect === "reading" ? "read" : "write",
    headers: { request: contract.effect === "changing" ? ["Idempotency-Key"] : [] },
    body: z.object({ workspaceId: z.string().min(1), input: contract.input }),
    response: json(z.object({ output: contract.output })),
    errors: []
  });
}
