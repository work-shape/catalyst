export const TOOL_GROUPS = [
  "documents",
  "web",
  "files",
  "results",
  "skills",
  "platform",
  "instance"
] as const;
export type ToolGroup = (typeof TOOL_GROUPS)[number];

export const TOOL_INPUT_PARSE_ERROR_CODES = ["invalid_json", "invalid_text"] as const;
export type ToolInputParseErrorCode = (typeof TOOL_INPUT_PARSE_ERROR_CODES)[number];
export const TOOL_DECISION_MODES = ["confirm", "approval"] as const;
export const TOOL_DECISION_OUTCOMES = ["confirmed", "declined", "expired", "cancelled"] as const;

export const TOOL_CALL_STATES = [
  "input_available",
  "waiting_for_decision",
  "output_available",
  "output_error"
] as const;

export const TOOL_DISPLAY_MODES = ["inline", "side_panel", "fullscreen"] as const;
export type ToolDisplayMode = (typeof TOOL_DISPLAY_MODES)[number];
