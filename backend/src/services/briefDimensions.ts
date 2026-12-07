import type {
  BriefFieldKey,
  QuestionPriority,
  RequirementCategory,
} from "@briefready/shared";

export interface BriefDimensionSpec {
  key: BriefFieldKey;
  category: RequirementCategory;
  missingStatement: string;
  fallbackQuestion: {
    priority: QuestionPriority;
    text: string;
    rationale: string;
  };
}

export const BRIEF_DIMENSION_SPECS: readonly BriefDimensionSpec[] = [
  {
    key: "deliverablesAndPages",
    category: "deliverable",
    missingStatement:
      "Exact deliverables, pages, and view breakdown are missing.",
    fallbackQuestion: {
      priority: "Blocker",
      text: "What exact pages, screens, or deliverables are required for launch?",
      rationale:
        "Deliverables and page scope must be confirmed before estimating or starting work.",
    },
  },
  {
    key: "coreFeatures",
    category: "feature",
    missingStatement:
      "Core functional features and user flows are not specified.",
    fallbackQuestion: {
      priority: "High",
      text: "Which core functional features and user flows must work in version 1?",
      rationale:
        "Concrete feature behavior is needed to prevent scope drift during implementation.",
    },
  },
  {
    key: "contentAndAssets",
    category: "responsibility",
    missingStatement:
      "Ownership of copy, images, branding, and content assets is not specified.",
    fallbackQuestion: {
      priority: "High",
      text: "Who will provide copy, photos, logos, and brand assets, and when will they be ready?",
      rationale:
        "Content and asset ownership prevents launch delays and rework.",
    },
  },
  {
    key: "deadline",
    category: "deadline",
    missingStatement:
      "Concrete target launch date or milestone schedule is missing.",
    fallbackQuestion: {
      priority: "Blocker",
      text: "What is your exact target launch date and any hard milestone deadlines?",
      rationale:
        "A calendar deadline is required to plan capacity and sequence milestones.",
    },
  },
  {
    key: "constraintsAndBudget",
    category: "constraint",
    missingStatement:
      "Budget ceiling, technical constraints, and hosting/platform limits are missing.",
    fallbackQuestion: {
      priority: "Blocker",
      text: "What is your target budget range and are there required platforms, tech stacks, or compliance constraints?",
      rationale:
        "Budget and technical constraints directly determine feasible architecture and scope.",
    },
  },
  {
    key: "definitionOfDone",
    category: "scope_limit",
    missingStatement:
      "Acceptance criteria and sign-off definition of done are not specified.",
    fallbackQuestion: {
      priority: "Medium",
      text: "What acceptance criteria or sign-off checks will confirm the project is complete and ready to launch?",
      rationale:
        "A shared definition of done prevents open-ended revision cycles.",
    },
  },
] as const;

export const BRIEF_DIMENSION_MAP: Record<BriefFieldKey, BriefDimensionSpec> = {
  deliverablesAndPages: BRIEF_DIMENSION_SPECS[0]!,
  coreFeatures: BRIEF_DIMENSION_SPECS[1]!,
  contentAndAssets: BRIEF_DIMENSION_SPECS[2]!,
  deadline: BRIEF_DIMENSION_SPECS[3]!,
  constraintsAndBudget: BRIEF_DIMENSION_SPECS[4]!,
  definitionOfDone: BRIEF_DIMENSION_SPECS[5]!,
};
