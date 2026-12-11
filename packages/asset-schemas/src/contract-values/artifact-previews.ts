export const SUPPORTED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif"
] as const;
export type SupportedImageMimeType = (typeof SUPPORTED_IMAGE_MIME_TYPES)[number];

export const ARTIFACT_PREVIEW_IMAGE_FORMATS = ["png", "webp", "jpeg"] as const;
export type ArtifactPreviewImageFormat = (typeof ARTIFACT_PREVIEW_IMAGE_FORMATS)[number];

export const ARTIFACT_PREVIEW_STATUSES = ["ready", "pending", "failed", "unsupported"] as const;
export type ArtifactPreviewStatus = (typeof ARTIFACT_PREVIEW_STATUSES)[number];

export const ARTIFACT_PREVIEW_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp"
] as const satisfies readonly SupportedImageMimeType[];

/** Server capture admission and the shared request lifecycle (browser transport retained). */
export const PREVIEW_CAPTURE_SIZES = ["phone", "tablet", "desktop"] as const;
export const PREVIEW_CAPTURE_STATUSES = ["pending", "answering", "captured", "refused"] as const;
export const SERVER_PREVIEW_CAPTURE_REFUSALS = ["capture_busy", "capture_failed"] as const;
