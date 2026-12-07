import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  clarifyRequest,
  getApiBaseUrl,
  normalizeApiBaseUrl,
  reviewRequest,
} from "../src/utils/apiClient.js";

describe("apiClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("normalizes trailing slashes and whitespace from VITE_API_BASE_URL so URLs never contain //api", async () => {
    expect(normalizeApiBaseUrl("  https://briefready-api.onrender.com///  ")).toBe(
      "https://briefready-api.onrender.com"
    );
    expect(normalizeApiBaseUrl("   ")).toBe("");

    vi.stubEnv("VITE_API_BASE_URL", " https://briefready-api.onrender.com/// ");
    expect(getApiBaseUrl()).toBe("https://briefready-api.onrender.com");

    const fetchSpy = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ sourceText: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchSpy);

    await reviewRequest({ text: "Build a modern website quickly for our shop." });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "https://briefready-api.onrender.com/api/review"
    );

    await clarifyRequest({
      originalRequest: "Build a modern website quickly for our shop.",
      clientReply: "3 pages: Home, Menu, Contact",
    });
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(
      "https://briefready-api.onrender.com/api/review/clarify"
    );
  });

  it("throws typed ApiClientError for 400 validation errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: "VALIDATION_ERROR",
            message: "Request text must be at least 20 characters.",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    await expect(reviewRequest({ text: "short" })).rejects.toMatchObject({
      name: "ApiClientError",
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Request text must be at least 20 characters.",
    } satisfies Partial<ApiClientError>);
  });

  it("throws typed ApiClientError for 429 rate-limit responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: "RATE_LIMIT_EXCEEDED",
            message: "Too many audit requests. Please try again later.",
          }),
          { status: 429, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    await expect(
      reviewRequest({ text: "Build a modern website quickly for our shop." })
    ).rejects.toMatchObject({
      name: "ApiClientError",
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
    } satisfies Partial<ApiClientError>);
  });

  it("throws typed ApiClientError for network failures and timeouts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch"))
    );

    await expect(
      reviewRequest({ text: "Build a modern website quickly for our shop." })
    ).rejects.toMatchObject({
      name: "ApiClientError",
      status: 0,
      code: "NETWORK_ERROR",
    } satisfies Partial<ApiClientError>);

    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abortErr));

    await expect(
      reviewRequest({ text: "Build a modern website quickly for our shop." })
    ).rejects.toMatchObject({
      name: "ApiClientError",
      status: 0,
      code: "TIMEOUT_ERROR",
    } satisfies Partial<ApiClientError>);
  });
});
