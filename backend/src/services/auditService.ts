import type {
  AuditResponse,
  BriefFields,
  ClarifyRequestPayload,
} from "@briefready/shared";
import { getEnvConfig } from "../config/env.js";
import { runDegradedFallback } from "./degradedFallback.js";
import {
  ExtractionError,
  GeminiExtractor,
  type BriefExtractor,
} from "./geminiExtractor.js";
import { verifyExtraction } from "./verificationEngine.js";

const CLARIFY_SEPARATOR = "\n\n--- Client Reply ---\n";

export interface AuditServiceDeps {
  extractor?: BriefExtractor;
}

export class AuditService {
  private readonly customExtractor?: BriefExtractor;

  constructor(deps: AuditServiceDeps = {}) {
    this.customExtractor = deps.extractor;
  }

  private resolveExtractor(): { extractor: BriefExtractor; hasApiKey: boolean } {
    if (this.customExtractor) {
      return { extractor: this.customExtractor, hasApiKey: true };
    }
    const env = getEnvConfig();
    return {
      extractor: new GeminiExtractor({
        apiKey: env.geminiApiKey,
        model: env.geminiModel,
        timeoutMs: env.geminiTimeoutMs,
      }),
      hasApiKey: Boolean(env.geminiApiKey),
    };
  }

  private async runPipeline(params: {
    sourceText: string;
    replyStartOffset: number | null;
    previousBriefFields?: Partial<BriefFields>;
  }): Promise<AuditResponse> {
    const startedAt = performance.now();
    const { extractor, hasApiKey } = this.resolveExtractor();

    if (!hasApiKey) {
      return runDegradedFallback({
        sourceText: params.sourceText,
        replyStartOffset: params.replyStartOffset,
        fallbackReason: "GEMINI_API_KEY is not configured.",
        processingTimeMs: Math.max(1, Math.round(performance.now() - startedAt)),
      });
    }

    try {
      const extraction = await extractor.extract(params.sourceText);
      return verifyExtraction({
        sourceText: params.sourceText,
        replyStartOffset: params.replyStartOffset,
        extraction,
        previousBriefFields: params.previousBriefFields,
        processingTimeMs: Math.max(1, Math.round(performance.now() - startedAt)),
      });
    } catch (error) {
      const fallbackReason =
        error instanceof ExtractionError
          ? `${error.reason}: ${error.message}`
          : error instanceof Error
            ? error.message
            : "AI extraction failed";

      return runDegradedFallback({
        sourceText: params.sourceText,
        replyStartOffset: params.replyStartOffset,
        fallbackReason,
        processingTimeMs: Math.max(1, Math.round(performance.now() - startedAt)),
      });
    }
  }

  async reviewRequest(text: string): Promise<AuditResponse> {
    const sourceText = text.trim();
    return this.runPipeline({
      sourceText,
      replyStartOffset: null,
    });
  }

  async clarifyRequest(payload: ClarifyRequestPayload): Promise<AuditResponse> {
    const original = payload.originalRequest.trim();
    const reply = payload.clientReply.trim();
    const sourceText = `${original}${CLARIFY_SEPARATOR}${reply}`;
    const replyStartOffset = original.length + CLARIFY_SEPARATOR.length;

    return this.runPipeline({
      sourceText,
      replyStartOffset,
      previousBriefFields: payload.previousBriefFields,
    });
  }
}
