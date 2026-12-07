export interface PiiMatch {
  type: "email" | "phone";
  value: string;
}

export interface PiiDetectionResult {
  hasEmail: boolean;
  hasPhone: boolean;
  matches: PiiMatch[];
}

interface PositionedMatch extends PiiMatch {
  start: number;
  end: number;
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const PHONE_CANDIDATE_REGEX =
  /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]?\d{3,4}(?!\w)|(?<!\w)\+?\d{10,15}(?!\w)/g;

const ISO_DATE_REGEX = /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/;

function isLikelyPhoneNumber(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (ISO_DATE_REGEX.test(trimmed)) {
    return false;
  }

  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return false;
  }

  if (digits.length >= 10) {
    return true;
  }

  // 7-9 digit numbers require clear phone formatting (e.g. +country, (area), or 3-4 local dash/space)
  return (
    trimmed.startsWith("+") ||
    /\(\d{2,4}\)/.test(trimmed) ||
    /^\d{3}[\s.-]\d{4}$/.test(trimmed)
  );
}

function collectPositionedPii(text: string): PositionedMatch[] {
  const matches: PositionedMatch[] = [];
  const emailSpans: Array<[number, number]> = [];

  const emailRegex = new RegExp(EMAIL_REGEX.source, "g");
  let emailMatch: RegExpExecArray | null;
  while ((emailMatch = emailRegex.exec(text)) !== null) {
    const start = emailMatch.index;
    const end = start + emailMatch[0].length;
    emailSpans.push([start, end]);
    matches.push({
      type: "email",
      value: emailMatch[0],
      start,
      end,
    });
  }

  const phoneRegex = new RegExp(PHONE_CANDIDATE_REGEX.source, "g");
  let phoneMatch: RegExpExecArray | null;
  while ((phoneMatch = phoneRegex.exec(text)) !== null) {
    const start = phoneMatch.index;
    const end = start + phoneMatch[0].length;
    const overlapsEmail = emailSpans.some(
      ([es, ee]) => start < ee && es < end
    );
    if (overlapsEmail) {
      continue;
    }

    if (!isLikelyPhoneNumber(phoneMatch[0])) {
      continue;
    }

    matches.push({
      type: "phone",
      value: phoneMatch[0].trim(),
      start,
      end,
    });
  }

  matches.sort((a, b) => a.start - b.start || a.end - b.end);
  return matches;
}

export function detectPii(text: string): PiiDetectionResult {
  const positioned = collectPositionedPii(text);
  const matches: PiiMatch[] = positioned.map(({ type, value }) => ({
    type,
    value,
  }));

  return {
    hasEmail: matches.some((m) => m.type === "email"),
    hasPhone: matches.some((m) => m.type === "phone"),
    matches,
  };
}

export function redactPii(text: string): string {
  const positioned = collectPositionedPii(text);
  if (positioned.length === 0) {
    return text;
  }

  let result = "";
  let cursor = 0;

  for (const match of positioned) {
    if (match.start < cursor) {
      continue;
    }
    result += text.slice(cursor, match.start);
    result += match.type === "email" ? "[REDACTED_EMAIL]" : "[REDACTED_PHONE]";
    cursor = match.end;
  }

  result += text.slice(cursor);
  return result;
}
