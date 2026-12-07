import type { TextOffsets } from "@briefready/shared";

export interface QuoteMatchResult {
  matched: boolean;
  offsets: TextOffsets | null;
  pass: "exact" | "normalized" | "none";
}

interface CharSpan {
  start: number;
  end: number;
}

interface NormalizedSource {
  text: string;
  spans: CharSpan[];
}

function normalizeChar(ch: string): string {
  switch (ch) {
    case "\u2018":
    case "\u2019":
      return "'";
    case "\u201C":
    case "\u201D":
      return '"';
    case "\u2013":
    case "\u2014":
      return "-";
    case "\u00A0":
      return " ";
    default:
      return ch.toLowerCase();
  }
}

function isWhitespaceChar(ch: string): boolean {
  return /\s/.test(ch) || ch === "\u00A0";
}

function buildNormalizedSource(sourceText: string): NormalizedSource {
  let out = "";
  const spans: CharSpan[] = [];
  let inWhitespace = false;
  let wsStart = -1;

  for (let i = 0; i < sourceText.length; i++) {
    const ch = sourceText.charAt(i);

    if (isWhitespaceChar(ch)) {
      if (!inWhitespace) {
        inWhitespace = true;
        wsStart = i;
        out += " ";
        spans.push({ start: wsStart, end: i + 1 });
      } else {
        const lastSpan = spans[spans.length - 1];
        if (lastSpan) {
          lastSpan.end = i + 1;
        }
      }
      continue;
    }

    inWhitespace = false;
    const normalized = normalizeChar(ch);
    for (let j = 0; j < normalized.length; j++) {
      out += normalized.charAt(j);
      spans.push({ start: i, end: i + 1 });
    }
  }

  return { text: out, spans };
}

function normalizeCitationText(raw: string): string {
  let out = "";
  let inWhitespace = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charAt(i);
    if (isWhitespaceChar(ch)) {
      if (!inWhitespace && out.length > 0) {
        inWhitespace = true;
        out += " ";
      }
      continue;
    }
    inWhitespace = false;
    out += normalizeChar(ch);
  }

  return out.trim();
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length < 2) {
    return trimmed;
  }

  const first = trimmed.charAt(0);
  const last = trimmed.charAt(trimmed.length - 1);
  const quotePairs: ReadonlyArray<readonly [string, string]> = [
    ['"', '"'],
    ["'", "'"],
    ["\u201C", "\u201D"],
    ["\u2018", "\u2019"],
  ];

  for (const [open, close] of quotePairs) {
    if (first === open && last === close) {
      return trimmed.slice(1, -1).trim();
    }
  }

  return trimmed;
}

function findNormalizedMatch(
  normalizedSource: NormalizedSource,
  candidateCitation: string
): TextOffsets | null {
  const normCitation = normalizeCitationText(candidateCitation);
  if (normCitation.length === 0) {
    return null;
  }

  const normIdx = normalizedSource.text.indexOf(normCitation);
  if (normIdx === -1) {
    return null;
  }

  const startSpan = normalizedSource.spans[normIdx];
  const endSpan = normalizedSource.spans[normIdx + normCitation.length - 1];
  if (!startSpan || !endSpan) {
    return null;
  }

  return [startSpan.start, endSpan.end];
}

export function matchQuote(
  sourceText: string,
  citation: string
): QuoteMatchResult {
  const trimmedCitation = citation.trim();
  if (trimmedCitation.length === 0 || sourceText.length === 0) {
    return { matched: false, offsets: null, pass: "none" };
  }

  // Pass 1: exact substring match
  const exactIdx = sourceText.indexOf(trimmedCitation);
  if (exactIdx !== -1) {
    return {
      matched: true,
      offsets: [exactIdx, exactIdx + trimmedCitation.length],
      pass: "exact",
    };
  }

  // Pass 2: index-preserving normalized match
  const normalizedSource = buildNormalizedSource(sourceText);

  const directNormalized = findNormalizedMatch(
    normalizedSource,
    trimmedCitation
  );
  if (directNormalized) {
    return {
      matched: true,
      offsets: directNormalized,
      pass: "normalized",
    };
  }

  const unwrapped = stripOuterQuotes(trimmedCitation);
  if (unwrapped !== trimmedCitation && unwrapped.length > 0) {
    const unwrappedMatch = findNormalizedMatch(normalizedSource, unwrapped);
    if (unwrappedMatch) {
      return {
        matched: true,
        offsets: unwrappedMatch,
        pass: "normalized",
      };
    }
  }

  return { matched: false, offsets: null, pass: "none" };
}
