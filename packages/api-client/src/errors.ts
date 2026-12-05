import {
  apiErrorResponseSchema,
  rateLimitedDetailsSchema,
  type ApiErrorCode
} from "@work-shape/catalyst-api-contract";
import { z } from "zod";

/**
 * The `details` a refusal names, such as its reason, the right it lacks or the run it recorded.
 * They differ by refusal and the body is untrusted, so each value is checked where it is read.
 */
export type ApiErrorDetails = Readonly<Record<string, unknown>>;

/**
 * Every way a call can fail once its input was accepted. `status` is the HTTP status, or 0 when
 * no response arrived. `payload` is what the server sent with a refusal; when the request never
 * got an answer or the answer could not be read, it is the underlying failure. The fields of a
 * refusal's error envelope are read from it once, each on its own: a field the contract refuses
 * is left out and hides none of the others.
 */
export class ApiError extends Error {
  readonly status: number;
  /** Response location and category only; never response contents or URL credentials. */
  responseInfo?: { url: string; contentType: string; body: string };
  readonly code?: ApiErrorCode;
  readonly payload: unknown;
  readonly correlationId?: string;
  /** The refusal's `details`, where it sent them as an object. */
  readonly details?: ApiErrorDetails;
  /** `details.reason`: the refusal's stable reason where it names one, such as `user_disabled`. */
  readonly reason?: string;
  /** How long a caller over a rate limit has to wait, from a 429 `RATE_LIMITED` answer. */
  readonly retryAfterSeconds?: number;

  constructor(status: number, message: string, payload: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
    const refusal = readRefusal(payload);
    this.code = refusal.code;
    this.correlationId = refusal.correlationId;
    this.details = refusal.details;
    this.reason = typeof refusal.details?.reason === "string" ? refusal.details.reason : undefined;
    this.retryAfterSeconds = rateLimitedDetailsSchema.safeParse(refusal.details).data
      ?.retryAfterSeconds;
  }
}

const REQUEST_FAILED = "API request failed";

/** The request got no answer, or the answer broke off. */
export function transportError(cause: unknown): ApiError {
  return new ApiError(0, REQUEST_FAILED, cause);
}

/** The server refused the call. Its body is untrusted and need not be an error envelope. */
export async function refusalError(response: Response): Promise<ApiError> {
  const text = await response.text().catch(() => "");
  const payload = parseJsonOrText(text);
  return new ApiError(response.status, readRefusal(payload).message ?? REQUEST_FAILED, payload);
}

/** The server answered a success whose body cannot be read as JSON. */
export function unreadableResponseError(status: number, cause: unknown): ApiError {
  return new ApiError(status, "API response is not valid JSON", cause);
}

/**
 * The server answered a success that the operation's schema refuses: usually a client of
 * another release than the server, such as an enum value or an event type this client does not
 * know. `paths` names where the answer differs and never what it held.
 */
export class ApiResponseShapeError extends ApiError {
  /** Dotted paths of the fields the schema refused, each once. */
  readonly paths: readonly string[];

  constructor(status: number, cause: z.ZodError) {
    super(status, "API response does not match the contract", cause);
    this.name = "ApiResponseShapeError";
    this.paths = [...new Set(cause.issues.map((issue) => issue.path.join(".") || "(root)"))];
  }
}

function parseJsonOrText(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    return text;
  }
}

const errorFields = apiErrorResponseSchema.shape.error.shape;
const envelopeSchema = z.object({ error: z.record(z.string(), z.unknown()) });
const detailsSchema = z.record(z.string(), z.unknown());

/** The fields of an error envelope, each as the contract types it, or left out. */
function readRefusal(payload: unknown): {
  code?: ApiErrorCode;
  message?: string;
  correlationId?: string;
  details?: ApiErrorDetails;
} {
  const error = envelopeSchema.safeParse(payload).data?.error;
  if (!error) return {};
  return {
    code: errorFields.code.safeParse(error.code).data,
    message: errorFields.message.safeParse(error.message).data,
    correlationId: errorFields.correlationId.safeParse(error.correlationId).data,
    details: detailsSchema.safeParse(error.details).data
  };
}

/** Add diagnostics without retaining the response text, query parameters or credentials. */
export function describeResponse(
  error: unknown,
  response: Response,
  url: string,
  text: string
): unknown {
  if (!(error instanceof ApiError)) return error;
  const address = new URL(response.url || url);
  address.username = "";
  address.password = "";
  address.search = "";
  address.hash = "";
  const mediaType = response.headers.get("content-type")?.split(";")[0]?.trim();
  const contentType =
    mediaType && /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/iu.test(mediaType)
      ? mediaType
      : "unknown content type";
  let body = "non-JSON text";
  if (contentType === "text/html" || /^\s*(?:<!doctype html|<html)(?:\s|>)/iu.test(text)) {
    body = "an HTML page instead of API JSON";
  } else {
    try {
      JSON.parse(text);
      body = "other JSON that does not match the API contract";
    } catch {
      // Only the category is retained.
    }
  }
  error.responseInfo = { url: address.toString(), contentType, body };
  return error;
}
