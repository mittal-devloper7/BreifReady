import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import {
  BRIEF_FIELD_KEYS,
  TO_BE_CONFIRMED,
} from "@briefready/shared";
import { createApp } from "../src/app.js";
import { AuditService } from "../src/services/auditService.js";
import {
  ExtractionError,
  type BriefExtractor,
} from "../src/services/geminiExtractor.js";

describe("degradedFallback (Stage 4)", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it("runs degraded_fallback cleanly when GEMINI_API_KEY is missing", async () => {
    delete process.env.GEMINI_API_KEY;
    const service = new AuditService();

    const text =
      "Hey, we need a modern website quickly for our cafe. Keep it simple.";
    const result = await service.reviewRequest(text);

    expect(result.auditMeta.mode).toBe("degraded_fallback");
    expect(result.auditMeta.fallbackReason).toContain("GEMINI_API_KEY");
    expect(result.deliverablesChecklist).toEqual([]);

    for (const key of BRIEF_FIELD_KEYS) {
      expect(result.briefFields[key]).toBe(TO_BE_CONFIRMED);
      expect(result.briefFieldMeta[key].confirmed).toBe(false);
    }

    expect(result.requirements).toHaveLength(6);
    for (const req of result.requirements) {
      expect(req.status).toBe("Missing");
      expect(req.citation).toBeNull();
      expect(req.verificationStatus).toBe("not_applicable");
    }

    expect(result.vagueTerms.length).toBeGreaterThanOrEqual(3);
    for (const vt of result.vagueTerms) {
      expect(text.slice(vt.offsets[0], vt.offsets[1])).toBe(vt.matchedText);
    }

    expect(result.questions.length).toBeGreaterThanOrEqual(5);
    expect(result.questions.length).toBeLessThanOrEqual(7);
  });

  it("falls back cleanly when Gemini throws a 429 / API error", async () => {
    const failingExtractor: BriefExtractor = {
      extract: async () => {
        throw new ExtractionError("api_error", "429 RESOURCE_EXHAUSTED");
      },
    };

    const service = new AuditService({ extractor: failingExtractor });
    const result = await service.reviewRequest(
      "Need a basic booking app for our salon by next month."
    );

    expect(result.auditMeta.mode).toBe("degraded_fallback");
    expect(result.auditMeta.fallbackReason).toContain("429");
    expect(result.deliverablesChecklist).toEqual([]);
    expect(result.questions.length).toBeGreaterThanOrEqual(5);
    expect(result.questions.length).toBeLessThanOrEqual(7);
  });

  it("falls back cleanly when Gemini times out", async () => {
    const timeoutExtractor: BriefExtractor = {
      extract: async () => {
        throw new ExtractionError(
          "timeout",
          "Gemini request exceeded 15000ms timeout."
        );
      },
    };

    const service = new AuditService({ extractor: timeoutExtractor });
    const result = await service.reviewRequest(
      "Redesign our landing page to look cleaner ASAP."
    );

    expect(result.auditMeta.mode).toBe("degraded_fallback");
    expect(result.auditMeta.fallbackReason).toContain("timeout");
    expect(result.deliverablesChecklist).toEqual([]);
    expect(result.questions.length).toBeGreaterThanOrEqual(5);
  });

  it("returns HTTP 200 with degraded_fallback on POST /api/review when API key is missing", async () => {
    delete process.env.GEMINI_API_KEY;
    const app = createApp();

    const res = await request(app).post("/api/review").send({
      text: "Hey, we need a modern website quickly for our cafe. Keep it simple.",
    });

    expect(res.status).toBe(200);
    expect(res.body.auditMeta.mode).toBe("degraded_fallback");
    expect(res.body.deliverablesChecklist).toEqual([]);
    expect(res.body.questions.length).toBeGreaterThanOrEqual(5);
    expect(res.body.questions.length).toBeLessThanOrEqual(7);
  });
});
