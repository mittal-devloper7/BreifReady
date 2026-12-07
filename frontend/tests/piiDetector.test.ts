import { describe, expect, it } from "vitest";
import { detectPii, redactPii } from "../src/utils/piiDetector.js";

describe("piiDetector", () => {
  it("detects email addresses and phone numbers accurately", () => {
    const text =
      "Contact Sarah at sarah.chen@acmecafe.com or call +1 (415) 555-0199 before launch.";
    const result = detectPii(text);

    expect(result.hasEmail).toBe(true);
    expect(result.hasPhone).toBe(true);
    expect(result.matches).toEqual([
      { type: "email", value: "sarah.chen@acmecafe.com" },
      { type: "phone", value: "+1 (415) 555-0199" },
    ]);
  });

  it("does not trigger false positives on '3 pages', 'Dec 20', years, or budgets", () => {
    const cleanText =
      "We need 3 pages by Dec 20, 2026 with a $5,000 budget and 2026-12-20 launch target.";
    const result = detectPii(cleanText);

    expect(result.hasEmail).toBe(false);
    expect(result.hasPhone).toBe(false);
    expect(result.matches).toEqual([]);
  });

  it("redactPii cleanly replaces detected emails and phone numbers", () => {
    const raw =
      "Reach me at founder@salon.co or 555-123-4567 for the 3 pages brief.";
    const redacted = redactPii(raw);

    expect(redacted).toBe(
      "Reach me at [REDACTED_EMAIL] or [REDACTED_PHONE] for the 3 pages brief."
    );
  });
});
