import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  SAMPLE_REQUESTS,
  TO_BE_CONFIRMED,
  type AuditResponse,
} from "@briefready/shared";
import { App } from "../src/App.js";

function makeVagueAuditResponse(sourceText: string): AuditResponse {
  return {
    sourceText,
    replyStartOffset: null,
    requirements: [
      {
        id: "req-1",
        category: "deliverable",
        statement: "Modern café website",
        status: "Unclear",
        citation: "modern website",
        verificationStatus: "verified",
        offsets: [15, 29],
        sourceSegment: "original",
      },
      {
        id: "req-2",
        category: "deadline",
        statement: "Target launch date is missing",
        status: "Missing",
        citation: null,
        verificationStatus: "not_applicable",
        offsets: null,
      },
    ],
    vagueTerms: [
      {
        id: "vt-1",
        term: "modern",
        matchedText: "modern",
        category: "visual",
        unsettledDecision: "Visual direction undefined",
        offsets: [15, 21],
        sourceSegment: "original",
        source: "lexicon",
      },
      {
        id: "vt-2",
        term: "quickly",
        matchedText: "quickly",
        category: "timeline",
        unsettledDecision: "Exact date missing",
        offsets: [30, 37],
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
        text: "What exact calendar date do you need the site live?",
        rationale: "Timeline clarity.",
        relatedTermOrField: "quickly",
      },
      {
        id: "q-2",
        priority: "High",
        text: "Which exact pages should be included?",
        rationale: "Scope clarity.",
        relatedTermOrField: "deliverablesAndPages",
      },
    ],
    auditMeta: {
      mode: "ai_verified",
      verifiedQuotes: 1,
      downgradedQuotes: 1,
      vagueTermsDetected: 2,
      unverifiedDeliverablesBlocked: 1,
      processingTimeMs: 42,
    },
  };
}

function makeClarifiedAuditResponse(
  originalRequest: string,
  clientReply: string
): AuditResponse {
  const separator = "\n\n--- Client Reply ---\n";
  const sourceText = `${originalRequest}${separator}${clientReply}`;
  const replyStartOffset = originalRequest.length + separator.length;

  return {
    sourceText,
    replyStartOffset,
    requirements: [
      {
        id: "req-1",
        category: "deliverable",
        statement: "3 pages: Home, Services, Contact",
        status: "Confirmed",
        citation: "3 pages: Home, Services, Contact",
        verificationStatus: "verified",
        offsets: [replyStartOffset, replyStartOffset + 32],
        sourceSegment: "reply",
        updated: true,
      },
      {
        id: "req-2",
        category: "deadline",
        statement: "Due Dec 20",
        status: "Confirmed",
        citation: "due Dec 20",
        verificationStatus: "verified",
        offsets: [replyStartOffset + 34, replyStartOffset + 44],
        sourceSegment: "reply",
        updated: true,
      },
      {
        id: "req-3",
        category: "responsibility",
        statement: "Client will send copy",
        status: "Confirmed",
        citation: "I will send copy",
        verificationStatus: "verified",
        offsets: [replyStartOffset + 46, sourceText.length],
        sourceSegment: "reply",
        updated: true,
      },
    ],
    vagueTerms: [],
    deliverablesChecklist: [
      {
        id: "del-1",
        text: "3 pages: Home, Services, Contact",
        requirementId: "req-1",
        citation: "3 pages: Home, Services, Contact",
        offsets: [replyStartOffset, replyStartOffset + 32],
        updated: true,
      },
    ],
    briefFields: {
      deliverablesAndPages: "3 pages: Home, Services, Contact",
      coreFeatures: TO_BE_CONFIRMED,
      contentAndAssets: "Client will send copy",
      deadline: "Due Dec 20",
      constraintsAndBudget: TO_BE_CONFIRMED,
      definitionOfDone: TO_BE_CONFIRMED,
    },
    briefFieldMeta: {
      deliverablesAndPages: {
        confirmed: true,
        updated: true,
        supportingRequirementIds: ["req-1"],
      },
      coreFeatures: {
        confirmed: false,
        updated: false,
        supportingRequirementIds: [],
      },
      contentAndAssets: {
        confirmed: true,
        updated: true,
        supportingRequirementIds: ["req-3"],
      },
      deadline: {
        confirmed: true,
        updated: true,
        supportingRequirementIds: ["req-2"],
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
        text: "What is your budget range?",
        rationale: "Budget needed.",
      },
    ],
    auditMeta: {
      mode: "ai_verified",
      verifiedQuotes: 3,
      downgradedQuotes: 0,
      vagueTermsDetected: 0,
      unverifiedDeliverablesBlocked: 0,
      processingTimeMs: 38,
    },
  };
}

describe("BriefReady App", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("populates textarea on sample pill click, detects & redacts PII, and submits to render split-pane workspace", async () => {
    const user = userEvent.setup();
    const sample = SAMPLE_REQUESTS[0]!;
    const mockFetch = vi.fn(async () => {
      return new Response(JSON.stringify(makeVagueAuditResponse(sample.text)), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", mockFetch);

    render(<App />);

    const reviewBtn = screen.getByRole("button", { name: /review request/i });
    expect(reviewBtn).toBeDisabled();

    // Test PII warning & redaction
    const textarea = screen.getByLabelText(/paste raw client request/i);
    await user.type(
      textarea,
      "Contact me at owner@cafe.com or 415-555-0199 for a modern website."
    );
    expect(
      screen.getByText(/detected personal contact info/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /redact detected pii/i })
    );
    expect((textarea as HTMLTextAreaElement).value).toContain(
      "[REDACTED_EMAIL]"
    );
    expect((textarea as HTMLTextAreaElement).value).toContain(
      "[REDACTED_PHONE]"
    );

    // Click sample pill
    await user.click(screen.getByRole("button", { name: sample.label }));
    expect((textarea as HTMLTextAreaElement).value).toBe(sample.text);
    expect(reviewBtn).toBeEnabled();

    await user.click(reviewBtn);

    // Split-pane workspace renders with Left Pane & 4 Tabs
    const leftPane = await screen.findByLabelText(/original client text pane/i);
    expect(leftPane).toBeInTheDocument();
    expect(
      within(leftPane).getByText(/verification audit summary/i)
    ).toBeInTheDocument();
    expect(
      within(leftPane).getByText(/1 unverified quote\(s\) auto-downgraded/i)
    ).toBeInTheDocument();

    expect(screen.getByRole("tab", { name: /breakdown \(2\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /vague terms \(2\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /editable brief/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /questions \(2\)/i })).toBeInTheDocument();

    // Click cited requirement -> highlights exact phrase in Left Pane (data-active="true")
    const citeButton = screen.getByRole("button", {
      name: /cite: "modern website"/i,
    });
    await user.click(citeButton);

    const activeSegments = leftPane.querySelectorAll('[data-active="true"]');
    expect(activeSegments.length).toBeGreaterThan(0);
    expect(
      Array.from(activeSegments)
        .map((el) => el.textContent)
        .join("")
    ).toBe("modern website");
  });

  it("enforces confirmed-only lock, supports inline editing + WhatsApp/Email toggle + copy, and updates via Clarification Loop", async () => {
    const user = userEvent.setup();
    const writeTextSpy = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    const initialText = "Build a modern website quickly for our cafe.";
    const replyText =
      "3 pages: Home, Services, Contact; due Dec 20; I will send copy";

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(makeVagueAuditResponse(initialText)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(makeClarifiedAuditResponse(initialText, replyText)),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        )
      );
    vi.stubGlobal("fetch", mockFetch);

    render(<App />);
    await user.type(
      screen.getByLabelText(/paste raw client request/i),
      initialText
    );
    await user.click(screen.getByRole("button", { name: /review request/i }));

    // Open Editable Brief tab and check 0 deliverables lock box + 6 "To be confirmed" fields
    const briefTab = await screen.findByRole("tab", { name: /editable brief/i });
    await user.click(briefTab);

    expect(
      screen.getByText(/0 confirmed deliverables found/i)
    ).toBeInTheDocument();

    const fieldLabels = [
      "Deliverables & Pages",
      "Core Features",
      "Content & Assets",
      "Target Deadline",
      "Constraints & Budget",
      "Definition of Done",
    ];
    for (const label of fieldLabels) {
      const input = screen.getByLabelText(label) as HTMLInputElement;
      expect(input.value).toBe(TO_BE_CONFIRMED);
    }

    // Inline edit Constraints & Budget manually (should be preserved across clarify!)
    const budgetInput = screen.getByLabelText(
      "Constraints & Budget"
    ) as HTMLInputElement;
    await user.clear(budgetInput);
    await user.type(budgetInput, "Max $3,000");
    expect(budgetInput.value).toBe("Max $3,000");

    // Copy Brief
    const panel = screen.getByRole("tabpanel");
    await user.click(within(panel).getByRole("button", { name: /copy brief/i }));
    await waitFor(() => {
      expect(writeTextSpy).toHaveBeenCalledTimes(1);
    });
    expect(writeTextSpy.mock.calls[0]?.[0]).toContain("Max $3,000");

    // Switch to Questions tab, toggle WhatsApp -> Email, and copy questions
    await user.click(screen.getByRole("tab", { name: /questions/i }));
    const preview = screen.getByLabelText(/formatted questions preview/i);
    expect(preview.textContent).not.toContain("Subject:");

    await user.click(screen.getByRole("button", { name: /^email$/i }));
    expect(preview.textContent).toContain(
      "Subject: Quick questions to finalize your project scope"
    );

    await user.click(
      screen.getByRole("button", { name: /copy questions/i })
    );
    await waitFor(() => {
      expect(writeTextSpy).toHaveBeenCalledTimes(2);
    });
    expect(writeTextSpy.mock.calls[1]?.[0]).toContain(
      "Subject: Quick questions to finalize your project scope"
    );

    // Open + Add Client Reply modal and submit clarification
    await user.click(
      screen.getByRole("button", { name: /\+ add client reply/i })
    );
    const dialog = screen.getByRole("dialog");
    const replyBox = within(dialog).getByLabelText(/client reply text/i);
    await user.type(replyBox, replyText);
    await user.click(
      within(dialog).getByRole("button", {
        name: /re-verify with client reply/i,
      })
    );

    // Verify promoted fields, manual edit preservation, and Updated badges
    await waitFor(() => {
      expect(
        screen.getByText(/clarification applied: 3 field\(s\) promoted/i)
      ).toBeInTheDocument();
    });

    expect(
      (screen.getByLabelText("Deliverables & Pages") as HTMLInputElement).value
    ).toBe("3 pages: Home, Services, Contact");
    expect(
      (screen.getByLabelText("Target Deadline") as HTMLInputElement).value
    ).toBe("Due Dec 20");
    expect(
      (screen.getByLabelText("Content & Assets") as HTMLInputElement).value
    ).toBe("Client will send copy");
    // Manual edit preserved!
    expect(
      (screen.getByLabelText("Constraints & Budget") as HTMLInputElement).value
    ).toBe("Max $3,000");

    expect(screen.getAllByText("Updated").length).toBeGreaterThanOrEqual(3);
  });

  it("renders amber Degraded Fallback banner when mode is degraded_fallback", async () => {
    const user = userEvent.setup();
    const initialText = "Build a modern website quickly for our cafe.";
    const degradedPayload: AuditResponse = {
      ...makeVagueAuditResponse(initialText),
      auditMeta: {
        mode: "degraded_fallback",
        verifiedQuotes: 0,
        downgradedQuotes: 0,
        vagueTermsDetected: 2,
        unverifiedDeliverablesBlocked: 0,
        processingTimeMs: 4,
        fallbackReason: "GEMINI_API_KEY is not configured.",
      },
    };

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(degradedPayload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    render(<App />);
    await user.type(
      screen.getByLabelText(/paste raw client request/i),
      initialText
    );
    await user.click(screen.getByRole("button", { name: /review request/i }));

    expect(
      await screen.findByText(/degraded fallback mode:/i)
    ).toBeInTheDocument();
    expect(screen.getByText("Degraded Mode")).toBeInTheDocument();
  });
});
