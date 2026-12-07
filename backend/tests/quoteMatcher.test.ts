import { describe, expect, it } from "vitest";
import { matchQuote } from "../src/services/quoteMatcher.js";

describe("quoteMatcher", () => {
  it("matches exact substrings and returns exact [start, end] offsets", () => {
    const sourceText =
      "We need 3 pages: Home, Services, Contact before December 20.";
    const citation = "3 pages: Home, Services, Contact";

    const result = matchQuote(sourceText, citation);
    expect(result.matched).toBe(true);
    expect(result.pass).toBe("exact");
    expect(result.offsets).not.toBeNull();

    const [start, end] = result.offsets!;
    expect(sourceText.slice(start, end)).toBe(citation);
  });

  it("normalizes curly quotes, repeated spaces, newlines, dashes, and case back to exact raw offsets", () => {
    const sourceText =
      "Client wants a  \u201CModern\u201D\n   website \u2014   mobile-friendly\u00A0layout by Dec 20.";
    const citation = '"modern" website - mobile-friendly layout';

    const result = matchQuote(sourceText, citation);
    expect(result.matched).toBe(true);
    expect(result.pass).toBe("normalized");
    expect(result.offsets).not.toBeNull();

    const [start, end] = result.offsets!;
    expect(sourceText.slice(start, end)).toBe(
      "\u201CModern\u201D\n   website \u2014   mobile-friendly\u00A0layout"
    );
  });

  it("handles LLM citations wrapped in extra outer quotation marks", () => {
    const sourceText = "Launch before the holiday rush for our cafe.";
    const citation = '"before the holiday rush"';

    const result = matchQuote(sourceText, citation);
    expect(result.matched).toBe(true);
    expect(result.offsets).not.toBeNull();
    const [start, end] = result.offsets!;
    expect(sourceText.slice(start, end)).toBe("before the holiday rush");
  });

  it("returns matched: false for paraphrased or fabricated quotes", () => {
    const sourceText =
      "Hey, we need a modern website quickly for our cafe. Keep it simple.";

    const paraphrased = matchQuote(
      sourceText,
      "contemporary website with rapid delivery"
    );
    expect(paraphrased).toEqual({
      matched: false,
      offsets: null,
      pass: "none",
    });

    const fabricated = matchQuote(sourceText, "budget is $5000 fixed");
    expect(fabricated).toEqual({
      matched: false,
      offsets: null,
      pass: "none",
    });

    const empty = matchQuote(sourceText, "   ");
    expect(empty).toEqual({
      matched: false,
      offsets: null,
      pass: "none",
    });
  });
});
