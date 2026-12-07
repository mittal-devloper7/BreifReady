import {
  BRIEF_FIELD_KEYS,
  TO_BE_CONFIRMED,
  type AuditResponse,
  type BriefFieldKey,
  type BriefFieldMeta,
  type BriefFields,
  type DeliverableItem,
  type RequirementItem,
  type SourceSegment,
} from "@briefready/shared";
import type {
  RawLlmExtraction,
  RawLlmRequirement,
} from "../validation/schemas.js";
import { BRIEF_DIMENSION_SPECS } from "./briefDimensions.js";
import { buildPrioritizedQuestions } from "./questionBuilder.js";
import { matchQuote } from "./quoteMatcher.js";
import { scanVagueTerms } from "./vagueTermScanner.js";

export interface VerifyExtractionInput {
  sourceText: string;
  replyStartOffset: number | null;
  extraction: RawLlmExtraction;
  previousBriefFields?: Partial<BriefFields>;
  processingTimeMs?: number;
}

function inferBriefField(req: RawLlmRequirement): BriefFieldKey {
  if (req.briefField && BRIEF_FIELD_KEYS.includes(req.briefField)) {
    return req.briefField;
  }

  const combined = `${req.statement} ${req.citation ?? ""}`.toLowerCase();

  switch (req.category) {
    case "deadline":
      return "deadline";
    case "constraint":
      return "constraintsAndBudget";
    case "responsibility":
      if (
        /\b(accept|sign[\s-]?off|definition of done|approval|launch criteria)\b/.test(
          combined
        )
      ) {
        return "definitionOfDone";
      }
      return "contentAndAssets";
    case "scope_limit":
      if (
        /\b(accept|sign[\s-]?off|definition of done|approval|launch criteria)\b/.test(
          combined
        )
      ) {
        return "definitionOfDone";
      }
      return "constraintsAndBudget";
    case "feature":
      return "coreFeatures";
    case "deliverable":
    default:
      if (
        /\b(accept|sign[\s-]?off|definition of done|approval|launch criteria)\b/.test(
          combined
        )
      ) {
        return "definitionOfDone";
      }
      if (
        /\b(copy|content|photo|image|logo|brand asset|text)\b/.test(combined) &&
        !/\b(page|pages|screen|screens|app|site|website|menu|portal)\b/.test(
          combined
        )
      ) {
        return "contentAndAssets";
      }
      return "deliverablesAndPages";
  }
}

function resolveSegment(
  startOffset: number,
  replyStartOffset: number | null
): SourceSegment {
  return replyStartOffset !== null && startOffset >= replyStartOffset
    ? "reply"
    : "original";
}

function createEmptyBriefState(): {
  briefFields: BriefFields;
  briefFieldMeta: BriefFieldMeta;
} {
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

  return { briefFields, briefFieldMeta };
}

export function verifyExtraction(input: VerifyExtractionInput): AuditResponse {
  const {
    sourceText,
    replyStartOffset,
    extraction,
    previousBriefFields,
    processingTimeMs = 0,
  } = input;

  let verifiedQuotes = 0;
  let downgradedQuotes = 0;
  let unverifiedDeliverablesBlocked = 0;

  const requirements: RequirementItem[] = [];
  const fieldByReqId = new Map<string, BriefFieldKey>();
  const coveredDimensions = new Set<BriefFieldKey>();

  // 1. Verify every LLM requirement citation against sourceText
  extraction.requirements.forEach((rawReq, idx) => {
    const reqId = `req-${idx + 1}`;
    const mappedField = inferBriefField(rawReq);
    fieldByReqId.set(reqId, mappedField);
    coveredDimensions.add(mappedField);

    if (rawReq.status === "Missing") {
      requirements.push({
        id: reqId,
        category: rawReq.category,
        statement: rawReq.statement.trim(),
        status: "Missing",
        citation: null,
        verificationStatus: "not_applicable",
        offsets: null,
      });
      return;
    }

    const rawCitation = rawReq.citation ?? "";
    const match = matchQuote(sourceText, rawCitation);

    if (rawReq.status === "Confirmed") {
      if (match.matched && match.offsets) {
        verifiedQuotes += 1;
        const segment = resolveSegment(match.offsets[0], replyStartOffset);
        const isUpdated = replyStartOffset !== null && segment === "reply";

        requirements.push({
          id: reqId,
          category: rawReq.category,
          statement: rawReq.statement.trim(),
          status: "Confirmed",
          citation: sourceText.slice(match.offsets[0], match.offsets[1]),
          verificationStatus: "verified",
          offsets: match.offsets,
          sourceSegment: segment,
          ...(isUpdated ? { updated: true } : {}),
        });
      } else {
        // Auto-downgrade rule: unverified Confirmed claims are NEVER allowed
        downgradedQuotes += 1;
        unverifiedDeliverablesBlocked += 1;

        requirements.push({
          id: reqId,
          category: rawReq.category,
          statement: rawReq.statement.trim(),
          status: "Unclear",
          citation: rawCitation.trim() || null,
          verificationStatus: "unverified_quote_flagged",
          offsets: null,
          note: "Quote not found in source text; downgraded from Confirmed.",
        });
      }
      return;
    }

    // rawReq.status === "Unclear"
    if (match.matched && match.offsets) {
      verifiedQuotes += 1;
      const segment = resolveSegment(match.offsets[0], replyStartOffset);
      const isUpdated = replyStartOffset !== null && segment === "reply";

      requirements.push({
        id: reqId,
        category: rawReq.category,
        statement: rawReq.statement.trim(),
        status: "Unclear",
        citation: sourceText.slice(match.offsets[0], match.offsets[1]),
        verificationStatus: "verified",
        offsets: match.offsets,
        sourceSegment: segment,
        ...(isUpdated ? { updated: true } : {}),
      });
    } else {
      downgradedQuotes += 1;
      requirements.push({
        id: reqId,
        category: rawReq.category,
        statement: rawReq.statement.trim(),
        status: "Unclear",
        citation: rawCitation.trim() || null,
        verificationStatus: "unverified_quote_flagged",
        offsets: null,
        note: "Quote not found in source text; flagged as unverified.",
      });
    }
  });

  // Ensure Missing items exist for core unresolved dimensions omitted by LLM
  let nextReqNumber = requirements.length + 1;
  for (const spec of BRIEF_DIMENSION_SPECS) {
    if (!coveredDimensions.has(spec.key)) {
      const reqId = `req-${nextReqNumber++}`;
      fieldByReqId.set(reqId, spec.key);
      requirements.push({
        id: reqId,
        category: spec.category,
        statement: spec.missingStatement,
        status: "Missing",
        citation: null,
        verificationStatus: "not_applicable",
        offsets: null,
      });
    }
  }

  // 2. Run deterministic Vague-Term Scanner merged with LLM vague terms
  const { vagueTerms, lexiconQuestions } = scanVagueTerms(
    sourceText,
    replyStartOffset,
    extraction.vagueTerms
  );

  // 3. Confirmed-Only Deliverables Gate (status === "Confirmed" && verificationStatus === "verified")
  const deliverablesChecklist: DeliverableItem[] = [];
  const seenDeliverableKeys = new Set<string>();

  for (const req of requirements) {
    if (
      req.status === "Confirmed" &&
      req.verificationStatus === "verified" &&
      (req.category === "deliverable" || req.category === "feature") &&
      req.offsets !== null &&
      req.citation !== null
    ) {
      const dedupeKey = `${req.statement.toLowerCase()}::${req.offsets[0]}-${req.offsets[1]}`;
      if (seenDeliverableKeys.has(dedupeKey)) {
        continue;
      }
      seenDeliverableKeys.add(dedupeKey);

      deliverablesChecklist.push({
        id: `del-${deliverablesChecklist.length + 1}`,
        text: req.statement,
        requirementId: req.id,
        citation: req.citation,
        offsets: req.offsets,
        ...(req.updated ? { updated: true } : {}),
      });
    }
  }

  // 4. 6 Mandatory Brief Fields Enforcement & Clarification Promotion
  const { briefFields, briefFieldMeta } = createEmptyBriefState();
  const fieldStatements = new Map<BriefFieldKey, string[]>();
  const fieldHasReplySupport = new Map<BriefFieldKey, boolean>();

  for (const key of BRIEF_FIELD_KEYS) {
    fieldStatements.set(key, []);
    fieldHasReplySupport.set(key, false);
  }

  for (const req of requirements) {
    if (req.status !== "Confirmed" || req.verificationStatus !== "verified") {
      continue;
    }

    const fieldKey = fieldByReqId.get(req.id) ?? "deliverablesAndPages";
    const list = fieldStatements.get(fieldKey)!;
    if (!list.some((s) => s.toLowerCase() === req.statement.toLowerCase())) {
      list.push(req.statement);
    }

    briefFieldMeta[fieldKey].supportingRequirementIds.push(req.id);
    if (req.sourceSegment === "reply") {
      fieldHasReplySupport.set(fieldKey, true);
    }
  }

  for (const key of BRIEF_FIELD_KEYS) {
    const statements = fieldStatements.get(key)!;
    if (statements.length === 0) {
      briefFields[key] = TO_BE_CONFIRMED;
      briefFieldMeta[key].confirmed = false;
      briefFieldMeta[key].updated = false;
      continue;
    }

    briefFields[key] = statements.join("; ");
    briefFieldMeta[key].confirmed = true;

    const wasPreviouslyUnresolved =
      previousBriefFields?.[key] === TO_BE_CONFIRMED;
    const promotedFromReply = fieldHasReplySupport.get(key) === true;

    briefFieldMeta[key].updated =
      replyStartOffset !== null && (promotedFromReply || wasPreviouslyUnresolved);
  }

  // 5. Question Deduplicator, Priority Ranker & Strict 5–7 Cap
  const questions = buildPrioritizedQuestions({
    llmQuestions: extraction.questions.map((q) => ({
      priority: q.priority,
      text: q.text,
      rationale: q.rationale,
      ...(q.relatedTermOrField
        ? { relatedTermOrField: q.relatedTermOrField }
        : {}),
    })),
    lexiconQuestions,
    briefFieldMeta,
  });

  return {
    sourceText,
    replyStartOffset,
    requirements,
    vagueTerms,
    deliverablesChecklist,
    briefFields,
    briefFieldMeta,
    questions,
    auditMeta: {
      mode: "ai_verified",
      verifiedQuotes,
      downgradedQuotes,
      vagueTermsDetected: vagueTerms.length,
      unverifiedDeliverablesBlocked,
      processingTimeMs,
    },
  };
}
