import type {
  AuditResponse,
  ClarifyRequestPayload,
  ReviewRequestPayload,
} from "@briefready/shared";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "RATE_LIMIT_EXCEEDED"
  | "NETWORK_ERROR"
  | "TIMEOUT_ERROR"
  | "SERVER_ERROR";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;

  constructor(message: string, status: number, code: ApiErrorCode) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_TIMEOUT_MS = 35_000;

export function normalizeApiBaseUrl(raw?: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.replace(/\/+$/, "");
}

export function getApiBaseUrl(): string {
  return normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
}

interface ErrorResponseShape {
  error?: string;
  message?: string;
}

async function postJson<TRequest, TResponse>(
  path: string,
  payload: TRequest,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<TResponse> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiClientError(
        "The request timed out while waiting for the server (the backend may still be waking up). Please try again in a few seconds.",
        0,
        "TIMEOUT_ERROR"
      );
    }
    throw new ApiClientError(
      "Could not reach the BriefReady server. Check your connection or backend status.",
      0,
      "NETWORK_ERROR"
    );
  }

  clearTimeout(timer);

  if (!response.ok) {
    let parsedError: ErrorResponseShape | undefined;
    try {
      parsedError = (await response.json()) as ErrorResponseShape;
    } catch {
      parsedError = undefined;
    }

    const message =
      parsedError?.message?.trim() ||
      `Request failed with HTTP ${response.status}.`;

    if (response.status === 400) {
      throw new ApiClientError(message, 400, "VALIDATION_ERROR");
    }
    if (response.status === 429) {
      throw new ApiClientError(message, 429, "RATE_LIMIT_EXCEEDED");
    }
    throw new ApiClientError(message, response.status, "SERVER_ERROR");
  }

  return (await response.json()) as TResponse;
}

export async function reviewRequest(
  payload: ReviewRequestPayload
): Promise<AuditResponse> {
  return postJson<ReviewRequestPayload, AuditResponse>("/api/review", payload);
}

export async function clarifyRequest(
  payload: ClarifyRequestPayload
): Promise<AuditResponse> {
  return postJson<ClarifyRequestPayload, AuditResponse>(
    "/api/review/clarify",
    payload
  );
}
