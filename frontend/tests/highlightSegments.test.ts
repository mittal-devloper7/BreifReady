import { describe, expect, it } from "vitest";
import type { RequirementItem, VagueTermFlag } from "@briefready/shared";
import { buildHighlightSegments } from "../src/utils/highlightSegments.js";

describe("buildHighlightSegments", () => {
  it("reconstructs exact sourceText across plain, confirmed, unclear, and overlapping spans with zero lost or duplicated chars", () => {
    const sourceText =
      "Hey, we need a modern website with a menu page and online booking ASAP.";
    // "modern website" -> [15, 29] (Unclear req)
    // "modern" -> [15, 21] (VagueTerm)
    // "menu page and online booking" -> [37, 65] (Confirmed req)
    // "online" -> [51, 57] (Unclear VagueTerm overlapping Confirmed)
    // "ASAP" -> [66, 70] (VagueTerm)
    const requirements: RequirementItem[] = [
      {
        id: "req-1",
        category: "deliverable",
        statement: "Modern website",
        status: "Unclear",
        citation: "modern website",
        verificationStatus: "verified",
        offsets: [15, 29],
      },
      {
        id: "req-2",
        category: "feature",
        statement: "Menu page and online booking",
        status: "Confirmed",
        citation: "menu page and online booking",
        verificationStatus: "verified",
        offsets: [37, 65],
      },
    ];

    const vagueTerms: VagueTermFlag[] = [
      {
        id: "vt-1",
        term: "modern",
        matchedText: "modern",
        category: "visual",
        unsettledDecision: "Style undefined",
        offsets: [15, 21],
        sourceSegment: "original",
        source: "lexicon",
      },
      {
        id: "vt-2",
        term: "ASAP",
        matchedText: "ASAP",
        category: "timeline",
        unsettledDecision: "No deadline",
        offsets: [66, 70],
        sourceSegment: "original",
        source: "lexicon",
      },
      {
        id: "vt-3",
        term: "online",
        matchedText: "online",
        category: "scope",
        unsettledDecision: "Provider undefined",
        offsets: [51, 57],
        sourceSegment: "original",
        source: "llm",
      },
    ];

    const segments = buildHighlightSegments(
      sourceText,
      requirements,
      vagueTerms
    );

    expect(segments.map((s) => s.text).join("")).toBe(sourceText);

    // Check monotonic contiguous coverage 0..sourceText.length
    expect(segments[0]?.start).toBe(0);
    expect(segments[segments.length - 1]?.end).toBe(sourceText.length);
    for (let i = 1; i < segments.length; i++) {
      expect(segments[i]?.start).toBe(segments[i - 1]?.end);
    }

    // Confirmed precedence over overlapping unclear inside [37, 65]
    const confirmedSeg = segments.find((s) => s.text === "online");
    expect(confirmedSeg?.kind).toBe("confirmed");
    expect(confirmedSeg?.linkedIds).toContain("req-2");
    expect(confirmedSeg?.linkedIds).toContain("vt-3");
  });

  it("correctly marks isActive only on segments overlapping activeTarget offsets", () => {
    const sourceText = "Build 3 pages: Home, Menu, Contact due Dec 20.";
    const requirements: RequirementItem[] = [
      {
        id: "req-1",
        category: "deliverable",
        statement: "3 pages",
        status: "Confirmed",
        citation: "3 pages: Home, Menu, Contact",
        verificationStatus: "verified",
        offsets: [6, 34],
      },
      {
        id: "req-2",
        category: "deadline",
        statement: "Dec 20",
        status: "Confirmed",
        citation: "Dec 20",
        verificationStatus: "verified",
        offsets: [39, 45],
      },
    ];

    const segments = buildHighlightSegments(sourceText, requirements, [], {
      offsets: [39, 45],
      id: "req-2",
    });

    expect(segments.map((s) => s.text).join("")).toBe(sourceText);
    const activeSegments = segments.filter((s) => s.isActive);
    expect(activeSegments).toHaveLength(1);
    expect(activeSegments[0]?.text).toBe("Dec 20");
    expect(segments.find((s) => s.text === "3 pages: Home, Menu, Contact")?.isActive).toBe(false);
  });

  it("handles empty text safely", () => {
    expect(buildHighlightSegments("", [], [])).toEqual([]);
  });
});
