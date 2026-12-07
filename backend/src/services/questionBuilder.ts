import {
  BRIEF_FIELD_KEYS,
  type BriefFieldKey,
  type BriefFieldMeta,
  type ClientQuestion,
  type QuestionPriority,
  type VagueTermCategory,
} from "@briefready/shared";
import { BRIEF_DIMENSION_SPECS } from "./briefDimensions.js";
import type { LexiconQuestionCandidate } from "./vagueTermScanner.js";

export interface QuestionCandidate {
  priority: QuestionPriority;
  text: string;
  rationale: string;
  relatedTermOrField?: string;
}

const PRIORITY_RANK: Record<QuestionPriority, number> = {
  Blocker: 0,
  High: 1,
  Medium: 2,
};

const MAX_QUESTIONS = 7;
const MIN_QUESTIONS_WHEN_GAPS_EXIST = 5;
const JACCARD_DUPLICATE_THRESHOLD = 0.6;

function normalizeQuestionText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(normalized: string): Set<string> {
  return new Set(normalized.split(" ").filter((t) => t.length > 0));
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) {
    return 1;
  }
  if (a.size === 0 || b.size === 0) {
    return 0;
  }

  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) {
      intersection += 1;
    }
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

interface IndexedCandidate {
  candidate: QuestionCandidate;
  normalized: string;
  tokens: Set<string>;
}

function isDuplicate(
  entry: IndexedCandidate,
  existing: IndexedCandidate[]
): number {
  for (let i = 0; i < existing.length; i++) {
    const current = existing[i]!;
    if (current.normalized === entry.normalized) {
      return i;
    }
    if (
      jaccardSimilarity(current.tokens, entry.tokens) >=
      JACCARD_DUPLICATE_THRESHOLD
    ) {
      return i;
    }
  }
  return -1;
}

function upsertDeduplicated(
  target: IndexedCandidate[],
  candidate: QuestionCandidate
): void {
  const normalized = normalizeQuestionText(candidate.text);
  if (!normalized) {
    return;
  }

  const entry: IndexedCandidate = {
    candidate: {
      priority: candidate.priority,
      text: candidate.text.trim(),
      rationale: candidate.rationale.trim(),
      ...(candidate.relatedTermOrField
        ? { relatedTermOrField: candidate.relatedTermOrField }
        : {}),
    },
    normalized,
    tokens: tokenize(normalized),
  };

  const dupIdx = isDuplicate(entry, target);
  if (dupIdx === -1) {
    target.push(entry);
    return;
  }

  const existing = target[dupIdx]!;
  if (
    PRIORITY_RANK[entry.candidate.priority] <
    PRIORITY_RANK[existing.candidate.priority]
  ) {
    target[dupIdx] = entry;
  }
}

function mapCategoryToField(category: VagueTermCategory): BriefFieldKey {
  switch (category) {
    case "timeline":
      return "deadline";
    case "budget":
      return "constraintsAndBudget";
    case "scope":
      return "deliverablesAndPages";
    case "visual":
    case "ux":
      return "coreFeatures";
  }
}

export function buildPrioritizedQuestions(params: {
  llmQuestions: readonly QuestionCandidate[];
  lexiconQuestions: readonly LexiconQuestionCandidate[];
  briefFieldMeta: BriefFieldMeta;
}): ClientQuestion[] {
  const pool: IndexedCandidate[] = [];

  for (const q of params.llmQuestions) {
    upsertDeduplicated(pool, q);
  }

  const coveredFields = new Set<BriefFieldKey>();
  for (const item of pool) {
    const rel = item.candidate.relatedTermOrField;
    if (rel && (BRIEF_FIELD_KEYS as readonly string[]).includes(rel)) {
      coveredFields.add(rel as BriefFieldKey);
    }
  }

  for (const lexQ of params.lexiconQuestions) {
    const mappedField = mapCategoryToField(lexQ.category);
    coveredFields.add(mappedField);
    upsertDeduplicated(pool, {
      priority: lexQ.priority,
      text: lexQ.text,
      rationale: lexQ.rationale,
      relatedTermOrField: lexQ.term,
    });
  }

  // Add fallback questions for unresolved brief dimensions not yet covered
  for (const spec of BRIEF_DIMENSION_SPECS) {
    if (params.briefFieldMeta[spec.key].confirmed) {
      continue;
    }
    if (!coveredFields.has(spec.key) || pool.length < MIN_QUESTIONS_WHEN_GAPS_EXIST) {
      upsertDeduplicated(pool, {
        priority: spec.fallbackQuestion.priority,
        text: spec.fallbackQuestion.text,
        rationale: spec.fallbackQuestion.rationale,
        relatedTermOrField: spec.key,
      });
      coveredFields.add(spec.key);
    }
  }

  // If still fewer than 5 and any unresolved dimensions remain, add remaining fallbacks
  if (pool.length < MIN_QUESTIONS_WHEN_GAPS_EXIST) {
    for (const spec of BRIEF_DIMENSION_SPECS) {
      if (params.briefFieldMeta[spec.key].confirmed) {
        continue;
      }
      upsertDeduplicated(pool, {
        priority: spec.fallbackQuestion.priority,
        text: spec.fallbackQuestion.text,
        rationale: spec.fallbackQuestion.rationale,
        relatedTermOrField: spec.key,
      });
      if (pool.length >= MIN_QUESTIONS_WHEN_GAPS_EXIST) {
        break;
      }
    }
  }

  // Sort strictly: Blocker > High > Medium
  pool.sort(
    (a, b) =>
      PRIORITY_RANK[a.candidate.priority] - PRIORITY_RANK[b.candidate.priority]
  );

  return pool.slice(0, MAX_QUESTIONS).map((entry, index) => ({
    id: `q-${index + 1}`,
    ...entry.candidate,
  }));
}
