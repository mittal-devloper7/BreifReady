import { describe, expect, it } from "vitest";
import { TO_BE_CONFIRMED, type BriefFields } from "@briefready/shared";
import {
  formatBriefOutput,
  formatQuestionsOutput,
  type EditableDeliverable,
  type EditableQuestion,
} from "../src/utils/formatters.js";

describe("formatters", () => {
  const sampleBriefFields: BriefFields = {
    deliverablesAndPages: "3 pages: Home, Services, Contact",
    coreFeatures: TO_BE_CONFIRMED,
    contentAndAssets: "Client will send copy",
    deadline: "Dec 20",
    constraintsAndBudget: TO_BE_CONFIRMED,
    definitionOfDone: TO_BE_CONFIRMED,
  };

  const sampleDeliverables: EditableDeliverable[] = [
    {
      id: "del-1",
      text: "3 pages: Home, Services, Contact",
      checked: true,
    },
  ];

  it("formats Plain Text and Markdown briefs preserving 'To be confirmed' and confirmed deliverables", () => {
    const md = formatBriefOutput(sampleBriefFields, sampleDeliverables, "markdown");
    expect(md).toContain("# Project Scope Brief");
    expect(md).toContain("- [x] 3 pages: Home, Services, Contact");
    expect(md).toContain("- **Target Deadline:** Dec 20");
    expect(md).toContain(`- **Core Features:** ${TO_BE_CONFIRMED}`);

    const plain = formatBriefOutput(sampleBriefFields, sampleDeliverables, "plain");
    expect(plain).toContain("PROJECT SCOPE BRIEF");
    expect(plain).toContain("[x] 3 pages: Home, Services, Contact");
    expect(plain).toContain(`Constraints & Budget: ${TO_BE_CONFIRMED}`);
  });

  it("outputs explicit empty checklist line when no confirmed deliverables exist", () => {
    const emptyFields: BriefFields = {
      deliverablesAndPages: TO_BE_CONFIRMED,
      coreFeatures: TO_BE_CONFIRMED,
      contentAndAssets: TO_BE_CONFIRMED,
      deadline: TO_BE_CONFIRMED,
      constraintsAndBudget: TO_BE_CONFIRMED,
      definitionOfDone: TO_BE_CONFIRMED,
    };

    const md = formatBriefOutput(emptyFields, [], "markdown");
    expect(md).toContain("No confirmed deliverables yet");

    const plain = formatBriefOutput(emptyFields, [], "plain");
    expect(plain).toContain("No confirmed deliverables yet");
  });

  it("formats WhatsApp and Email question messages cleanly", () => {
    const questions: EditableQuestion[] = [
      {
        id: "q-1",
        priority: "Blocker",
        text: "What is your exact launch date?",
        rationale: "Deadline needed.",
      },
      {
        id: "q-2",
        priority: "High",
        text: "Which core features must ship in v1?",
        rationale: "Scope clarity.",
      },
    ];

    const wa = formatQuestionsOutput(questions, "whatsapp");
    expect(wa).not.toContain("Subject:");
    expect(wa).toContain("1. [Blocker] What is your exact launch date?");
    expect(wa).toContain("2. Which core features must ship in v1?");

    const email = formatQuestionsOutput(questions, "email");
    expect(email).toContain(
      "Subject: Quick questions to finalize your project scope"
    );
    expect(email).toContain("1. [Blocker] What is your exact launch date?");
    expect(email).toContain("Best regards,");
  });
});
