import { describe, expect, it, vi } from "vitest";
import {
  BRIEF_FIELD_KEYS,
  TO_BE_CONFIRMED,
} from "@briefready/shared";
import {
  ExtractionError,
  GeminiExtractor,
  type GeminiClientLike,
} from "../src/services/geminiExtractor.js";
import { verifyExtraction } from "../src/services/verificationEngine.js";
import type { RawLlmExtraction } from "../src/validation/schemas.js";

describe("verificationEngine", () => {
  it("auto-downgrades 100% (3/3) fabricated Confirmed quotes and blocks them from deliverablesChecklist", () => {
    const sourceText =
      "Hey, we need a modern website quickly for our cafe. Customers should see our menu.";

    const mockedExtraction: RawLlmExtraction = {
      requirements: [
        {
          category: "deliverable",
          statement: "5 custom WordPress pages with blog",
          status: "Confirmed",
          citation: "5 custom WordPress pages with blog",
        },
        {
          category: "feature",
          statement: "Stripe checkout and table reservations",
          status: "Confirmed",
          citation: "Stripe checkout and table reservations",
        },
        {
          category: "constraint",
          statement: "Fixed budget of $4,500",
          status: "Confirmed",
          citation: "Fixed budget of $4,500",
        },
        {
          category: "feature",
          statement: "Customers should see our menu",
          status: "Confirmed",
          citation: "Customers should see our menu",
        },
      ],
      vagueTerms: [],
      questions: [],
    };

    const result = verifyExtraction({
      sourceText,
      replyStartOffset: null,
      extraction: mockedExtraction,
    });

    const fabricatedIds = new Set(["req-1", "req-2", "req-3"]);
    const downgradedItems = result.requirements.filter((r) =>
      fabricatedIds.has(r.id)
    );

    expect(downgradedItems).toHaveLength(3);
    for (const item of downgradedItems) {
      expect(item.status).toBe("Unclear");
      expect(item.verificationStatus).toBe("unverified_quote_flagged");
      expect(item.offsets).toBeNull();
      expect(item.note).toContain("downgraded from Confirmed");
    }

    expect(result.auditMeta.downgradedQuotes).toBe(3);
    expect(result.auditMeta.unverifiedDeliverablesBlocked).toBe(3);
    expect(result.auditMeta.verifiedQuotes).toBe(1);

    // Only the verified menu feature can enter deliverablesChecklist
    expect(result.deliverablesChecklist).toHaveLength(1);
    expect(result.deliverablesChecklist[0]?.requirementId).toBe("req-4");
    for (const del of result.deliverablesChecklist) {
      expect(fabricatedIds.has(del.requirementId)).toBe(false);
    }
  });

  it("enforces Confirmed-Only Lock: sets all 6 mandatory briefFields to 'To be confirmed' and emits 0 deliverables when nothing is confirmed", () => {
    const sourceText = "Build a modern website quickly";
    const extraction: RawLlmExtraction = {
      requirements: [
        {
          category: "deliverable",
          statement: "Build a modern website",
          status: "Unclear",
          citation: "modern website",
        },
        {
          category: "deadline",
          statement: "Deliver quickly",
          status: "Unclear",
          citation: "quickly",
        },
      ],
      vagueTerms: [
        {
          term: "modern",
          unsettledDecision: "Visual design direction undefined",
          category: "visual",
        },
      ],
      questions: [],
    };

    const result = verifyExtraction({
      sourceText,
      replyStartOffset: null,
      extraction,
    });

    expect(result.deliverablesChecklist).toEqual([]);
    for (const key of BRIEF_FIELD_KEYS) {
      expect(result.briefFields[key]).toBe(TO_BE_CONFIRMED);
      expect(result.briefFieldMeta[key].confirmed).toBe(false);
      expect(result.briefFieldMeta[key].updated).toBe(false);
    }
  });

  it("promotes clarified fields from 'To be confirmed' with reply offsets and updated: true", () => {
    const original = "Build a modern website quickly";
    const separator = "\n\n--- Client Reply ---\n";
    const reply = "3 pages: Home, Services, Contact; due Dec 20; I will send copy";
    const sourceText = `${original}${separator}${reply}`;
    const replyStartOffset = original.length + separator.length;

    const extraction: RawLlmExtraction = {
      requirements: [
        {
          category: "deliverable",
          statement: "Modern website aesthetic",
          status: "Unclear",
          citation: "modern website",
        },
        {
          category: "deliverable",
          statement: "3 pages: Home, Services, Contact",
          status: "Confirmed",
          citation: "3 pages: Home, Services, Contact",
        },
        {
          category: "deadline",
          statement: "Due Dec 20",
          status: "Confirmed",
          citation: "due Dec 20",
        },
        {
          category: "responsibility",
          statement: "Client will send copy",
          status: "Confirmed",
          citation: "I will send copy",
        },
      ],
      vagueTerms: [],
      questions: [],
    };

    const result = verifyExtraction({
      sourceText,
      replyStartOffset,
      extraction,
      previousBriefFields: {
        deliverablesAndPages: TO_BE_CONFIRMED,
        coreFeatures: TO_BE_CONFIRMED,
        contentAndAssets: TO_BE_CONFIRMED,
        deadline: TO_BE_CONFIRMED,
        constraintsAndBudget: TO_BE_CONFIRMED,
        definitionOfDone: TO_BE_CONFIRMED,
      },
    });

    expect(result.briefFields.deliverablesAndPages).toBe(
      "3 pages: Home, Services, Contact"
    );
    expect(result.briefFields.deadline).toBe("Due Dec 20");
    expect(result.briefFields.contentAndAssets).toBe("Client will send copy");

    expect(result.briefFieldMeta.deliverablesAndPages.confirmed).toBe(true);
    expect(result.briefFieldMeta.deliverablesAndPages.updated).toBe(true);
    expect(result.briefFieldMeta.deadline.confirmed).toBe(true);
    expect(result.briefFieldMeta.deadline.updated).toBe(true);
    expect(result.briefFieldMeta.contentAndAssets.confirmed).toBe(true);
    expect(result.briefFieldMeta.contentAndAssets.updated).toBe(true);

    // Remaining unresolved fields stay locked
    expect(result.briefFields.coreFeatures).toBe(TO_BE_CONFIRMED);
    expect(result.briefFields.constraintsAndBudget).toBe(TO_BE_CONFIRMED);
    expect(result.briefFields.definitionOfDone).toBe(TO_BE_CONFIRMED);
    expect(result.briefFieldMeta.coreFeatures.updated).toBe(false);

    // Check exact offsets in reply segment
    const promotedReqs = result.requirements.filter((r) => r.updated === true);
    expect(promotedReqs).toHaveLength(3);
    for (const req of promotedReqs) {
      expect(req.sourceSegment).toBe("reply");
      expect(req.offsets).not.toBeNull();
      expect(req.offsets![0]).toBeGreaterThanOrEqual(replyStartOffset);
      expect(sourceText.slice(req.offsets![0], req.offsets![1])).toBe(
        req.citation
      );
    }

    expect(result.deliverablesChecklist).toHaveLength(1);
    expect(result.deliverablesChecklist[0]?.updated).toBe(true);
  });

  it("detects seeded lexicon vague terms across 10 varied requests, deduplicates questions, enforces priority order, and caps at 7", () => {
    const variedRequests = [
      {
        text: "We need a modern website quickly for our boutique bakery.",
        expectedTerms: ["modern", "quickly"],
      },
      {
        text: "Keep the layout simple and clean so customers do not get lost.",
        expectedTerms: ["simple", "clean"],
      },
      {
        text: "Can you redesign it to look cleaner and launch ASAP please?",
        expectedTerms: ["cleaner", "ASAP"],
      },
      {
        text: "Make the dashboard user-friendly and fast for mobile visitors.",
        expectedTerms: ["user-friendly", "fast"],
      },
      {
        text: "Just build a basic MVP that is scalable for future teams.",
        expectedTerms: ["basic", "scalable"],
      },
      {
        text: "Looking for an affordable landing page we can launch soon.",
        expectedTerms: ["affordable", "soon"],
      },
      {
        text: "Needs to feel professional and nice for enterprise leads.",
        expectedTerms: ["professional", "nice"],
      },
      {
        text: "Users should find our booking form easily and finish next month.",
        expectedTerms: ["easily", "next month"],
      },
      {
        text: "Let's launch before the holiday rush with a lightweight store.",
        expectedTerms: ["before the holiday rush", "lightweight"],
      },
      {
        text: "Add some final polish so our team looks modern and professional.",
        expectedTerms: ["polish", "modern", "professional"],
      },
    ];

    const priorityRank = { Blocker: 0, High: 1, Medium: 2 } as const;

    for (const sample of variedRequests) {
      const extraction: RawLlmExtraction = {
        requirements: [],
        vagueTerms: [],
        questions: [
          {
            priority: "Medium",
            text: "What exact target launch date do you need the final deliverable live by?",
            rationale: "Duplicate test question",
          },
          {
            priority: "Blocker",
            text: "What exact target launch date do you need the final deliverable live by?",
            rationale: "Duplicate higher priority test question",
          },
          {
            priority: "High",
            text: "Which existing brand guidelines or logo files are ready?",
            rationale: "Asset readiness",
          },
          {
            priority: "Medium",
            text: "Do you want analytics tracking enabled at launch?",
            rationale: "Analytics setup",
          },
          {
            priority: "Medium",
            text: "Who will test and sign off before DNS cutover?",
            rationale: "QA sign-off",
          },
          {
            priority: "High",
            text: "Are there third-party integrations required in phase 1?",
            rationale: "Integrations check",
          },
          {
            priority: "Blocker",
            text: "What is your maximum budget ceiling for this release?",
            rationale: "Budget scope",
          },
          {
            priority: "Medium",
            text: "Do you require multi-language support at launch?",
            rationale: "Localization check",
          },
        ],
      };

      const result = verifyExtraction({
        sourceText: sample.text,
        replyStartOffset: null,
        extraction,
      });

      const detectedLower = result.vagueTerms.map((vt) =>
        vt.term.toLowerCase()
      );
      for (const expected of sample.expectedTerms) {
        expect(detectedLower).toContain(expected.toLowerCase());
      }

      for (const vt of result.vagueTerms) {
        expect(sample.text.slice(vt.offsets[0], vt.offsets[1])).toBe(
          vt.matchedText
        );
      }

      // Strict cap <= 7 and >= 5 when gaps exist
      expect(result.questions.length).toBeLessThanOrEqual(7);
      expect(result.questions.length).toBeGreaterThanOrEqual(5);

      // Strict priority order: Blocker <= High <= Medium
      for (let i = 1; i < result.questions.length; i++) {
        const prev = result.questions[i - 1]!;
        const curr = result.questions[i]!;
        expect(priorityRank[prev.priority]).toBeLessThanOrEqual(
          priorityRank[curr.priority]
        );
      }

      // Deduplicated normalized text
      const normalizedSet = new Set(
        result.questions.map((q) => q.text.toLowerCase().trim())
      );
      expect(normalizedSet.size).toBe(result.questions.length);
    }
  });
});

describe("GeminiExtractor", () => {
  it("wraps text in <client_request>, uses temperature 0.1 and responseSchema, and performs 1 corrective retry on schema validation error", async () => {
    const calls: Array<{
      model: string;
      contents: string;
      temperature: number;
      responseMimeType: string;
    }> = [];

    const mockClient: GeminiClientLike = {
      models: {
        generateContent: vi.fn(async (params) => {
          calls.push({
            model: params.model,
            contents: params.contents,
            temperature: params.config.temperature,
            responseMimeType: params.config.responseMimeType,
          });

          if (calls.length === 1) {
            // Invalid: Missing item must have citation: null
            return {
              text: JSON.stringify({
                requirements: [
                  {
                    category: "deadline",
                    statement: "Launch date missing",
                    status: "Missing",
                    citation: "should-be-null",
                  },
                ],
                vagueTerms: [],
                questions: [],
              }),
            };
          }

          return {
            text: JSON.stringify({
              requirements: [
                {
                  category: "deadline",
                  statement: "Launch date missing",
                  status: "Missing",
                  citation: null,
                },
              ],
              vagueTerms: [],
              questions: [],
            }),
          };
        }),
      },
    };

    const extractor = new GeminiExtractor({
      apiKey: "test-key",
      model: "gemini-2.5-flash",
      timeoutMs: 2000,
      client: mockClient,
    });

    const result = await extractor.extract("Build a modern website quickly.");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.model).toBe("gemini-2.5-flash");
    expect(calls[0]?.temperature).toBe(0.1);
    expect(calls[0]?.responseMimeType).toBe("application/json");
    expect(calls[0]?.contents).toContain("<client_request>\nBuild a modern website quickly.\n</client_request>");
    expect(calls[1]?.contents).toContain("failed schema validation");
    expect(result.requirements[0]?.citation).toBeNull();
  });

  it("throws ExtractionError('timeout') when model exceeds timeoutMs", async () => {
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
      timeoutMs: 30,
      client: slowClient,
    });

    await expect(
      extractor.extract("Need a modern website quickly for our shop.")
    ).rejects.toMatchObject({
      name: "ExtractionError",
      reason: "timeout",
    } satisfies Partial<ExtractionError>);
  });
});
