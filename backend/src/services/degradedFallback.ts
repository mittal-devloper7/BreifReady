import {
  BRIEF_FIELD_KEYS,
  TO_BE_CONFIRMED,
  type AuditResponse,
  type BriefFieldMeta,
  type BriefFields,
  type RequirementItem,
} from "@briefready/shared";
import { BRIEF_DIMENSION_SPECS } from "./briefDimensions.js";
import { buildPrioritizedQuestions } from "./questionBuilder.js";
import { scanVagueTerms } from "./vagueTermScanner.js";

export interface DegradedFallbackInput {
  sourceText: string;
  replyStartOffset: number | null;
  fallbackReason: string;
  processingTimeMs?: number;
}

export function runDegradedFallback(
  input: DegradedFallbackInput
): AuditResponse {
  const {
    sourceText,
    replyStartOffset,
    fallbackReason,
    processingTimeMs = 0,
  } = input;

  const { vagueTerms, lexiconQuestions } = scanVagueTerms(
    sourceText,
    replyStartOffset,
    []
  );

  const requirements: RequirementItem[] = BRIEF_DIMENSION_SPECS.map(
    (spec, index) => ({
      id: `req-${index + 1}`,
      category: spec.category,
      statement: spec.missingStatement,
      status: "Missing",
      citation: null,
      verificationStatus: "not_applicable",
      offsets: null,
    })
  );

  const briefFields = {} as BriefFields;
  const briefFieldMeta = {} as BriefFieldMeta;

  for (const key of BRIEF_FIELD_KEYS) {
    briefFields[key] = TO_BE_CONFIRMED;
    briefFieldMeta[key] = {
      confirmed: false,
      updated: false,
      supportingRequirementIds: [],
    };
  }

  const questions = buildPrioritizedQuestions({
    llmQuestions: [],
    lexiconQuestions,
    briefFieldMeta,
  });

  return {
    sourceText,
    replyStartOffset,
    requirements,
    vagueTerms,
    deliverablesChecklist: [],
    briefFields,
    briefFieldMeta,
    questions,
    auditMeta: {
      mode: "degraded_fallback",
      verifiedQuotes: 0,
      downgradedQuotes: 0,
      vagueTermsDetected: vagueTerms.length,
      unverifiedDeliverablesBlocked: 0,
      processingTimeMs,
      fallbackReason,
    },
  };
}
