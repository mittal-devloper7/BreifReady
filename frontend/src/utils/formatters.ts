import {
  BRIEF_FIELD_KEYS,
  TO_BE_CONFIRMED,
  type BriefFieldKey,
  type BriefFields,
  type QuestionPriority,
  type TextOffsets,
} from "@briefready/shared";

export interface EditableDeliverable {
  id: string;
  text: string;
  checked: boolean;
  requirementId?: string;
  citation?: string;
  offsets?: TextOffsets;
  updated?: boolean;
  isManual?: boolean;
}

export interface EditableQuestion {
  id: string;
  priority: QuestionPriority;
  text: string;
  rationale: string;
  relatedTermOrField?: string;
}

export const BRIEF_FIELD_LABELS: Record<BriefFieldKey, string> = {
  deliverablesAndPages: "Deliverables & Pages",
  coreFeatures: "Core Features",
  contentAndAssets: "Content & Assets",
  deadline: "Target Deadline",
  constraintsAndBudget: "Constraints & Budget",
  definitionOfDone: "Definition of Done",
};

function sanitizeFieldValue(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : TO_BE_CONFIRMED;
}

export function formatBriefOutput(
  briefFields: BriefFields,
  deliverables: readonly EditableDeliverable[],
  format: "plain" | "markdown"
): string {
  const activeDeliverables = deliverables.filter(
    (d) => d.text.trim().length > 0 && d.checked
  );

  if (format === "markdown") {
    const lines: string[] = [
      "# Project Scope Brief",
      "",
      "## Confirmed Deliverables Checklist",
    ];

    if (activeDeliverables.length === 0) {
      lines.push("- No confirmed deliverables yet");
    } else {
      for (const item of activeDeliverables) {
        lines.push(`- [x] ${item.text.trim()}`);
      }
    }

    lines.push("", "## Scope Dimensions");
    for (const key of BRIEF_FIELD_KEYS) {
      const label = BRIEF_FIELD_LABELS[key];
      const val = sanitizeFieldValue(briefFields[key]);
      lines.push(`- **${label}:** ${val}`);
    }

    return lines.join("\n");
  }

  // Plain Text format
  const lines: string[] = [
    "PROJECT SCOPE BRIEF",
    "===================",
    "",
    "CONFIRMED DELIVERABLES CHECKLIST",
  ];

  if (activeDeliverables.length === 0) {
    lines.push("- No confirmed deliverables yet");
  } else {
    for (const item of activeDeliverables) {
      lines.push(`[x] ${item.text.trim()}`);
    }
  }

  lines.push("", "SCOPE DIMENSIONS");
  for (const key of BRIEF_FIELD_KEYS) {
    const label = BRIEF_FIELD_LABELS[key];
    const val = sanitizeFieldValue(briefFields[key]);
    lines.push(`${label}: ${val}`);
  }

  return lines.join("\n");
}

export function formatQuestionsOutput(
  questions: readonly EditableQuestion[],
  format: "whatsapp" | "email"
): string {
  const validQuestions = questions.filter((q) => q.text.trim().length > 0);

  if (format === "email") {
    const lines: string[] = [
      "Subject: Quick questions to finalize your project scope",
      "",
      "Hi,",
      "",
      "Thanks for sharing your project details. Before I lock in the confirmed scope, deliverables, and timeline, could you please clarify the questions below?",
      "",
    ];

    if (validQuestions.length === 0) {
      lines.push("No open questions at this time.");
    } else {
      validQuestions.forEach((q, idx) => {
        const tag = q.priority === "Blocker" ? "[Blocker] " : "";
        lines.push(`${idx + 1}. ${tag}${q.text.trim()}`);
      });
    }

    lines.push(
      "",
      "Once you reply with these details, I'll send over the updated project brief for final confirmation.",
      "",
      "Best regards,"
    );
    return lines.join("\n");
  }

  // WhatsApp format — warm, scannable, minimal bloat
  const lines: string[] = [
    "Hi! Thanks for sharing the project details. Quick questions before I lock in the final scope & timeline:",
    "",
  ];

  if (validQuestions.length === 0) {
    lines.push("All key details are confirmed!");
  } else {
    validQuestions.forEach((q, idx) => {
      const tag = q.priority === "Blocker" ? "[Blocker] " : "";
      lines.push(`${idx + 1}. ${tag}${q.text.trim()}`);
    });
  }

  lines.push("", "Once you reply, I'll send the updated scope summary.");
  return lines.join("\n");
}
