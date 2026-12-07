import type {
  RequirementItem,
  TextOffsets,
  VagueTermFlag,
} from "@briefready/shared";

export type SegmentKind = "plain" | "confirmed" | "unclear";

export interface HighlightSegment {
  text: string;
  start: number;
  end: number;
  kind: SegmentKind;
  linkedIds: string[];
  isActive: boolean;
}

interface SourceSpan {
  start: number;
  end: number;
  id: string;
  kind: Exclude<SegmentKind, "plain">;
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

export function buildHighlightSegments(
  sourceText: string,
  requirements: readonly RequirementItem[],
  vagueTerms: readonly VagueTermFlag[],
  activeTarget?: { offsets: TextOffsets; id: string } | null
): HighlightSegment[] {
  const length = sourceText.length;
  if (length === 0) {
    return [];
  }

  const spans: SourceSpan[] = [];
  const boundaries = new Set<number>([0, length]);

  const addSpan = (
    rawOffsets: TextOffsets | null,
    id: string,
    kind: Exclude<SegmentKind, "plain">
  ) => {
    if (!rawOffsets) {
      return;
    }
    const start = Math.max(0, Math.min(length, rawOffsets[0]));
    const end = Math.max(0, Math.min(length, rawOffsets[1]));
    if (start >= end) {
      return;
    }
    spans.push({ start, end, id, kind });
    boundaries.add(start);
    boundaries.add(end);
  };

  for (const req of requirements) {
    if (
      req.verificationStatus === "verified" &&
      (req.status === "Confirmed" || req.status === "Unclear")
    ) {
      addSpan(
        req.offsets,
        req.id,
        req.status === "Confirmed" ? "confirmed" : "unclear"
      );
    }
  }

  for (const vt of vagueTerms) {
    addSpan(vt.offsets, vt.id, "unclear");
  }

  let activeStart = -1;
  let activeEnd = -1;
  if (activeTarget?.offsets) {
    const start = Math.max(0, Math.min(length, activeTarget.offsets[0]));
    const end = Math.max(0, Math.min(length, activeTarget.offsets[1]));
    if (start < end) {
      activeStart = start;
      activeEnd = end;
      boundaries.add(start);
      boundaries.add(end);
    }
  }

  const sortedPoints = Array.from(boundaries).sort((a, b) => a - b);
  const rawSegments: HighlightSegment[] = [];

  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const start = sortedPoints[i]!;
    const end = sortedPoints[i + 1]!;
    if (start >= end) {
      continue;
    }

    const covering = spans.filter(
      (span) => span.start <= start && span.end >= end
    );
    const hasConfirmed = covering.some((span) => span.kind === "confirmed");
    const hasUnclear = covering.some((span) => span.kind === "unclear");
    const isActive =
      activeStart !== -1 && activeStart < end && start < activeEnd;

    let kind: SegmentKind = "plain";
    if (hasConfirmed) {
      kind = "confirmed";
    } else if (hasUnclear) {
      kind = "unclear";
    } else if (isActive) {
      kind = "unclear";
    }

    const linkedIds = Array.from(new Set(covering.map((span) => span.id)));
    if (isActive && activeTarget?.id && !linkedIds.includes(activeTarget.id)) {
      linkedIds.push(activeTarget.id);
    }
    linkedIds.sort();

    rawSegments.push({
      text: sourceText.slice(start, end),
      start,
      end,
      kind,
      linkedIds,
      isActive,
    });
  }

  // Merge adjacent segments with identical visual styling & linked IDs
  const merged: HighlightSegment[] = [];
  for (const seg of rawSegments) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.end === seg.start &&
      prev.kind === seg.kind &&
      prev.isActive === seg.isActive &&
      arraysEqual(prev.linkedIds, seg.linkedIds)
    ) {
      prev.text += seg.text;
      prev.end = seg.end;
    } else {
      merged.push({ ...seg });
    }
  }

  return merged;
}
