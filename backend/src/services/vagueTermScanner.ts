import { readFileSync } from "node:fs";
import type {
  QuestionPriority,
  SourceSegment,
  TextOffsets,
  VagueTermCategory,
  VagueTermFlag,
} from "@briefready/shared";
import type { RawLlmVagueTerm } from "../validation/schemas.js";
import { matchQuote } from "./quoteMatcher.js";

export interface LexiconEntry {
  term: string;
  pattern: string;
  category: VagueTermCategory;
  unsettledDecision: string;
  suggestedQuestion: string;
  priority: QuestionPriority;
}

export interface LexiconQuestionCandidate {
  term: string;
  priority: QuestionPriority;
  text: string;
  rationale: string;
  category: VagueTermCategory;
  sourceSegment: SourceSegment;
}

export interface VagueTermScanResult {
  vagueTerms: VagueTermFlag[];
  lexiconQuestions: LexiconQuestionCandidate[];
}

const LEXICON: readonly LexiconEntry[] = JSON.parse(
  readFileSync(new URL("../data/vagueTermsLexicon.json", import.meta.url), "utf8")
) as LexiconEntry[];

function offsetsOverlap(a: TextOffsets, b: TextOffsets): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

function getSourceSegment(
  startOffset: number,
  replyStartOffset: number | null
): SourceSegment {
  return replyStartOffset !== null && startOffset >= replyStartOffset
    ? "reply"
    : "original";
}

export function scanVagueTerms(
  sourceText: string,
  replyStartOffset: number | null,
  llmVagueTerms: readonly RawLlmVagueTerm[] = []
): VagueTermScanResult {
  const flags: VagueTermFlag[] = [];
  const lexiconQuestions: LexiconQuestionCandidate[] = [];
  const seenLexiconQuestionTerms = new Set<string>();
  let nextId = 1;

  // Deterministic lexicon regex scan
  for (const entry of LEXICON) {
    const regex = new RegExp(entry.pattern, "gi");
    let match: RegExpExecArray | null;

    while ((match = regex.exec(sourceText)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }

      const start = match.index;
      const end = start + match[0].length;
      const span: TextOffsets = [start, end];

      const existingOverlap = flags.find((flag) =>
        offsetsOverlap(flag.offsets, span)
      );
      if (existingOverlap) {
        continue;
      }

      const sourceSegment = getSourceSegment(start, replyStartOffset);
      flags.push({
        id: `vt-${nextId++}`,
        term: entry.term,
        matchedText: sourceText.slice(start, end),
        category: entry.category,
        unsettledDecision: entry.unsettledDecision,
        offsets: span,
        sourceSegment,
        source: "lexicon",
      });

      const normalizedTermKey = entry.term.toLowerCase();
      if (!seenLexiconQuestionTerms.has(normalizedTermKey)) {
        seenLexiconQuestionTerms.add(normalizedTermKey);
        lexiconQuestions.push({
          term: entry.term,
          priority: entry.priority,
          text: entry.suggestedQuestion,
          rationale: `Clarifies vague term "${entry.term}": ${entry.unsettledDecision}`,
          category: entry.category,
          sourceSegment,
        });
      }
    }
  }

  // Merge LLM-extracted vague terms only when grounded in sourceText
  for (const llmTerm of llmVagueTerms) {
    const match = matchQuote(sourceText, llmTerm.term);
    if (!match.matched || !match.offsets) {
      continue;
    }

    const llmOffsets = match.offsets;
    const overlappingFlag = flags.find((flag) =>
      offsetsOverlap(flag.offsets, llmOffsets)
    );

    if (overlappingFlag) {
      if (overlappingFlag.source === "lexicon") {
        overlappingFlag.source = "both";
      }
      continue;
    }

    const sourceSegment = getSourceSegment(llmOffsets[0], replyStartOffset);
    flags.push({
      id: `vt-${nextId++}`,
      term: llmTerm.term.trim(),
      matchedText: sourceText.slice(llmOffsets[0], llmOffsets[1]),
      category: llmTerm.category ?? "scope",
      unsettledDecision: llmTerm.unsettledDecision.trim(),
      offsets: llmOffsets,
      sourceSegment,
      source: "llm",
    });
  }

  flags.sort((a, b) => a.offsets[0] - b.offsets[0] || a.offsets[1] - b.offsets[1]);

  // Re-number IDs deterministically in offset order
  flags.forEach((flag, idx) => {
    flag.id = `vt-${idx + 1}`;
  });

  return {
    vagueTerms: flags,
    lexiconQuestions,
  };
}
