import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TO_BE_CONFIRMED, type AuditResponse } from "@briefready/shared";
import { App } from "../src/App.js";

function makeInitialAudit(sourceText: string): AuditResponse {
  return {
    sourceText,
    replyStartOffset: null,
    requirements: [
      {
        id: "req-1",
        category: "deliverable",
        statement: "Modern website",
        status: "Unclear",
        citation: "modern website",
        verificationStatus: "verified",
        offsets: [8, 22],
        sourceSegment: "original",
      },
    ],
    vagueTerms: [
      {
        id: "vt-1",
        term: "modern",
        matchedText: "modern",
        category: "visual",
        unsettledDecision: "Visual direction undefined",
        offsets: [8, 14],
        sourceSegment: "original",
        source: "lexicon",
      },
    ],
    deliverablesChecklist: [],
    briefFields: {
      deliverablesAndPages: TO_BE_CONFIRMED,
      coreFeatures: TO_BE_CONFIRMED,
      contentAndAssets: TO_BE_CONFIRMED,
      deadline: TO_BE_CONFIRMED,
      constraintsAndBudget: TO_BE_CONFIRMED,
      definitionOfDone: TO_BE_CONFIRMED,
    },
    briefFieldMeta: {
      deliverablesAndPages: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      coreFeatures: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      contentAndAssets: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      deadline: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      constraintsAndBudget: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      definitionOfDone: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
    },
    questions: [
      {
        id: "q-1",
        priority: "Blocker",
        text: "What is your exact launch deadline?",
        rationale: "Deadline needed.",
      },
    ],
    auditMeta: {
      mode: "ai_verified",
      verifiedQuotes: 1,
      downgradedQuotes: 0,
      vagueTermsDetected: 1,
      unverifiedDeliverablesBlocked: 0,
      processingTimeMs: 15,
    },
  };
}

function makeDeadlineClarifiedAudit(
  originalText: string,
  replyText: string
): AuditResponse {
  const separator = "\n\n--- Client Reply ---\n";
  const sourceText = `${originalText}${separator}${replyText}`;
  const replyStartOffset = originalText.length + separator.length;

  return {
    sourceText,
    replyStartOffset,
    requirements: [
      {
        id: "req-1",
        category: "deadline",
        statement: "Due Dec 20",
        status: "Confirmed",
        citation: "Due Dec 20",
        verificationStatus: "verified",
        offsets: [replyStartOffset, sourceText.length],
        sourceSegment: "reply",
        updated: true,
      },
    ],
    vagueTerms: [],
    deliverablesChecklist: [],
    briefFields: {
      deliverablesAndPages: TO_BE_CONFIRMED,
      coreFeatures: TO_BE_CONFIRMED,
      contentAndAssets: TO_BE_CONFIRMED,
      deadline: "Due Dec 20",
      constraintsAndBudget: TO_BE_CONFIRMED,
      definitionOfDone: TO_BE_CONFIRMED,
    },
    briefFieldMeta: {
      deliverablesAndPages: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      coreFeatures: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      contentAndAssets: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      deadline: {
        confirmed: true,
        updated: true,
        supportingRequirementIds: ["req-1"],
      },
      constraintsAndBudget: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      definitionOfDone: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
    },
    questions: [
      {
        id: "q-1",
        priority: "Blocker",
        text: "What exact pages are required?",
        rationale: "Scope needed.",
      },
    ],
    auditMeta: {
      mode: "ai_verified",
      verifiedQuotes: 1,
      downgradedQuotes: 0,
      vagueTermsDetected: 0,
      unverifiedDeliverablesBlocked: 0,
      processingTimeMs: 18,
    },
  };
}

describe("Accessibility & Manual Edit Preservation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("supports keyboard ArrowRight/ArrowLeft tab navigation, Escape modal close, and preserves manual edits across clarification", async () => {
    const user = userEvent.setup();
    const initialText = "Build a modern website quickly for our shop.";
    const replyText = "Due Dec 20";

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(makeInitialAudit(initialText)), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify(makeDeadlineClarifiedAudit(initialText, replyText)),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
        )
    );

    render(<App />);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/paste raw client request/i),
      initialText
    );
    await user.click(screen.getByRole("button", { name: /review request/i }));

    const breakdownTab = await screen.findByRole("tab", {
      name: /breakdown/i,
    });
    breakdownTab.focus();
    expect(breakdownTab).toHaveAttribute("aria-selected", "true");

    // ArrowRight moves through Vague Terms -> Editable Brief -> Questions
    await user.keyboard("{ArrowRight}");
    const vagueTab = screen.getByRole("tab", { name: /vague terms/i });
    expect(vagueTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(vagueTab);

    await user.keyboard("{ArrowRight}");
    const briefTab = screen.getByRole("tab", { name: /editable brief/i });
    expect(briefTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(briefTab);

    // ArrowLeft returns cleanly to Vague Terms and ArrowRight back to Editable Brief
    await user.keyboard("{ArrowLeft}");
    expect(vagueTab).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowRight}");
    expect(briefTab).toHaveAttribute("aria-selected", "true");

    // Manually edit Constraints & Budget
    const budgetInput = screen.getByLabelText(
      "Constraints & Budget"
    ) as HTMLInputElement;
    await user.clear(budgetInput);
    await user.type(budgetInput, "Fixed $4,200 cap");
    expect(budgetInput.value).toBe("Fixed $4,200 cap");

    // Open Clarify Modal -> verify focus lands on reply textarea -> Escape closes modal
    await user.click(
      screen.getByRole("button", { name: /\+ add client reply/i })
    );
    const dialog = screen.getByRole("dialog");
    const replyTextarea = within(dialog).getByLabelText(/client reply text/i);
    expect(document.activeElement).toBe(replyTextarea);

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // Re-open modal and submit reply confirming Target Deadline
    await user.click(
      screen.getByRole("button", { name: /\+ add client reply/i })
    );
    const reopenedDialog = screen.getByRole("dialog");
    await user.type(
      within(reopenedDialog).getByLabelText(/client reply text/i),
      replyText
    );
    await user.click(
      within(reopenedDialog).getByRole("button", {
        name: /re-verify with client reply/i,
      })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/clarification applied: 1 field\(s\) promoted/i)
      ).toBeInTheDocument();
    });

    // Manually edited field MUST stay intact while Target Deadline promotes with Updated badge
    expect(
      (screen.getByLabelText("Constraints & Budget") as HTMLInputElement).value
    ).toBe("Fixed $4,200 cap");
    expect(
      (screen.getByLabelText("Target Deadline") as HTMLInputElement).value
    ).toBe("Due Dec 20");
    expect(screen.getAllByText("Updated").length).toBeGreaterThanOrEqual(1);
  });
});
