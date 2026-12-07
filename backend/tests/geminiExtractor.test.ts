import { describe, expect, it, vi } from "vitest";
import {
  ExtractionError,
  GeminiExtractor,
  normalizeRawLlmPayload,
  type GeminiClientLike,
} from "../src/services/geminiExtractor.js";

describe("GeminiExtractor hardening", () => {
  it("normalizeRawLlmPayload strips markdown code fences, coerces Missing placeholder citations and invalid briefFields to null, and leaves Confirmed citations untouched", () => {
    const fenced = [
      "```json",
      JSON.stringify({
        requirements: [
          {
            category: "deadline",
            statement: "Deadline is missing",
            status: "Missing",
            citation: "",
            briefField: "unknown_field",
          },
          {
            category: "constraint",
            statement: "Budget missing",
            status: "Missing",
            citation: "N/A",
            briefField: "",
          },
          {
            category: "deliverable",
            statement: "Menu page",
            status: "Confirmed",
            citation: "see our menu",
            briefField: "deliverablesAndPages",
          },
        ],
      }),
      "```",
    ].join("\n");

    const normalized = normalizeRawLlmPayload(fenced) as {
      requirements: Array<{
        status: string;
        citation: unknown;
        briefField: unknown;
      }>;
      vagueTerms: unknown[];
      questions: unknown[];
    };

    expect(normalized.requirements[0]?.citation).toBeNull();
    expect(normalized.requirements[0]?.briefField).toBeNull();
    expect(normalized.requirements[1]?.citation).toBeNull();
    expect(normalized.requirements[1]?.briefField).toBeNull();
    expect(normalized.requirements[2]?.citation).toBe("see our menu");
    expect(normalized.requirements[2]?.briefField).toBe("deliverablesAndPages");
    expect(normalized.vagueTerms).toEqual([]);
    expect(normalized.questions).toEqual([]);

    // Ensure Confirmed with empty citation is NOT fabricated/coerced to null
    const badConfirmed = normalizeRawLlmPayload({
      requirements: [
        {
          category: "feature",
          statement: "Unverified item",
          status: "Confirmed",
          citation: "",
        },
      ],
    }) as { requirements: Array<{ citation: unknown }> };
    expect(badConfirmed.requirements[0]?.citation).toBe("");
  });

  it("configures thinkingBudget: 0 and maxOutputTokens: 4096, runs 1 corrective retry on Joi validation failure, and succeeds on attempt 2", async () => {
    const capturedConfigs: Array<{
      temperature: number;
      maxOutputTokens: number;
      thinkingBudget: number;
    }> = [];

    const mockClient: GeminiClientLike = {
      models: {
        generateContent: vi.fn(async (params) => {
          capturedConfigs.push({
            temperature: params.config.temperature,
            maxOutputTokens: params.config.maxOutputTokens,
            thinkingBudget: params.config.thinkingConfig.thinkingBudget,
          });

          if (capturedConfigs.length === 1) {
            // Fails Joi because Confirmed citation is missing/empty
            return {
              text: JSON.stringify({
                requirements: [
                  {
                    category: "deliverable",
                    statement: "Website",
                    status: "Confirmed",
                    citation: "",
                  },
                ],
                vagueTerms: [],
                questions: [],
              }),
            };
          }

          return {
            text: "```json\n" +
              JSON.stringify({
                requirements: [
                  {
                    category: "deliverable",
                    statement: "3 pages: Home, Services, Contact",
                    status: "Confirmed",
                    citation: "3 pages: Home, Services, Contact",
                    briefField: "deliverablesAndPages",
                  },
                ],
                vagueTerms: [],
                questions: [],
              }) +
              "\n```",
          };
        }),
      },
    };

    const extractor = new GeminiExtractor({
      apiKey: "test-key",
      model: "gemini-2.5-flash",
      timeoutMs: 5000,
      client: mockClient,
    });

    const result = await extractor.extract("3 pages: Home, Services, Contact");
    expect(capturedConfigs).toHaveLength(2);
    expect(capturedConfigs[0]).toEqual({
      temperature: 0.1,
      maxOutputTokens: 4096,
      thinkingBudget: 0,
    });
    expect(result.requirements[0]?.citation).toBe(
      "3 pages: Home, Services, Contact"
    );
  });

  it("throws typed ExtractionError('timeout') when model call exceeds timeoutMs", async () => {
    const slowClient: GeminiClientLike = {
      models: {
        generateContent: async ({ config }) =>
          new Promise((_resolve, reject) => {
            config.abortSignal.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          }),
      },
    };

    const extractor = new GeminiExtractor({
      apiKey: "test-key",
      timeoutMs: 25,
      client: slowClient,
    });

    await expect(
      extractor.extract("Need a modern website quickly for our cafe.")
    ).rejects.toMatchObject({
      name: "ExtractionError",
      reason: "timeout",
    } satisfies Partial<ExtractionError>);
  });
});
