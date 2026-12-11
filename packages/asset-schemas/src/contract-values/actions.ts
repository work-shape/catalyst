/**
 * The values the HTTP contract of an instance is written with: scopes, actions, error codes
 * and the limits a request is checked against. They hold no behaviour. The private packages
 * of the platform read them from here, so that the contract and what enforces it cannot
 * drift apart.
 */

import { AGENT_ACTIONS } from "./agent";
import { SKILL_ACTIONS } from "./skill";
import { CONNECTION_ACTIONS } from "./connection";
import { APP_ACTIONS } from "./app";
import { WORKFLOW_ACTIONS } from "./workflow";
import { DATA_STORE_ACTIONS } from "./data-store";
import { KNOWLEDGE_BASE_ACTIONS } from "./knowledge-base";
import { MAIL_SENDER_ACTIONS } from "./mail-sender";
import { GUARDRAIL_ACTIONS } from "./guardrail";
import { TOOL_ACTIONS } from "./tool";
import { OPERATIONS_ACTIONS } from "./operations";
import { FEEDBACK_ACTIONS } from "./feedback";
import { ADMINISTRATION_ACTIONS } from "./administration";
import { WORKSPACE_ACTIONS } from "./workspace";
import { PROJECT_ACTIONS } from "./project";

/**
 * Every right of the platform, one file per domain under `contract-values/`. The order is kept:
 * `GRANTABLE_ACTIONS` filters it, and the rights dialog lists rights in it.
 */
export const ACTIONS = [
  ...AGENT_ACTIONS,
  ...SKILL_ACTIONS,
  ...CONNECTION_ACTIONS,
  ...APP_ACTIONS,
  ...WORKFLOW_ACTIONS,
  ...DATA_STORE_ACTIONS,
  ...KNOWLEDGE_BASE_ACTIONS,
  ...MAIL_SENDER_ACTIONS,
  ...GUARDRAIL_ACTIONS,
  ...TOOL_ACTIONS,
  ...OPERATIONS_ACTIONS,
  ...FEEDBACK_ACTIONS,
  ...ADMINISTRATION_ACTIONS,
  ...WORKSPACE_ACTIONS,
  ...PROJECT_ACTIONS
] as const;

export type PlatformAction = (typeof ACTIONS)[number];
