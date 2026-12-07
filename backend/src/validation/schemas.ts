import Joi from "joi";
import {
  BRIEF_FIELD_KEYS,
  type BriefFieldKey,
  type ClarifyRequestPayload,
  type QuestionPriority,
  type RequirementCategory,
  type RequirementStatus,
  type ReviewRequestPayload,
  type VagueTermCategory,
} from "@briefready/shared";

export interface RawLlmRequirement {
  category: RequirementCategory;
  statement: string;
  status: RequirementStatus;
  citation: string | null;
  briefField?: BriefFieldKey | null;
}

export interface RawLlmVagueTerm {
  term: string;
  unsettledDecision: string;
  category?: VagueTermCategory;
}

export interface RawLlmQuestion {
  priority: QuestionPriority;
  text: string;
  rationale: string;
  relatedTermOrField?: string | null;
}

export interface RawLlmExtraction {
  requirements: RawLlmRequirement[];
  vagueTerms: RawLlmVagueTerm[];
  questions: RawLlmQuestion[];
}

export const reviewRequestSchema = Joi.object<ReviewRequestPayload>({
  text: Joi.string().trim().min(20).max(8000).required().messages({
    "string.base": "Request text must be a string.",
    "string.empty": "Request text is required.",
    "string.min": "Request text must be at least 20 characters.",
    "string.max": "Request text must not exceed 8000 characters.",
    "any.required": "Request text is required.",
  }),
}).required();

const previousBriefFieldsSchema = Joi.object({
  deliverablesAndPages: Joi.string().max(4000),
  coreFeatures: Joi.string().max(4000),
  contentAndAssets: Joi.string().max(4000),
  deadline: Joi.string().max(4000),
  constraintsAndBudget: Joi.string().max(4000),
  definitionOfDone: Joi.string().max(4000),
});

export const clarifyRequestSchema = Joi.object<ClarifyRequestPayload>({
  originalRequest: Joi.string().trim().min(20).max(8000).required().messages({
    "string.min": "Original request must be at least 20 characters.",
    "string.max": "Original request must not exceed 8000 characters.",
    "any.required": "Original request is required.",
  }),
  clientReply: Joi.string().trim().min(5).max(4000).required().messages({
    "string.min": "Client reply must be at least 5 characters.",
    "string.max": "Client reply must not exceed 4000 characters.",
    "any.required": "Client reply is required.",
  }),
  previousBriefFields: previousBriefFieldsSchema.optional(),
}).required();

export const llmOutputSchema = Joi.object<RawLlmExtraction>({
  requirements: Joi.array()
    .items(
      Joi.object<RawLlmRequirement>({
        category: Joi.string()
          .valid(
            "deliverable",
            "feature",
            "constraint",
            "deadline",
            "responsibility",
            "scope_limit"
          )
          .required(),
        statement: Joi.string().trim().min(1).required(),
        status: Joi.string().valid("Confirmed", "Unclear", "Missing").required(),
        citation: Joi.when("status", {
          is: "Missing",
          then: Joi.valid(null).required(),
          otherwise: Joi.string().trim().min(1).required(),
        }),
        briefField: Joi.string()
          .valid(...BRIEF_FIELD_KEYS)
          .allow(null)
          .optional(),
      })
    )
    .required(),
  vagueTerms: Joi.array()
    .items(
      Joi.object<RawLlmVagueTerm>({
        term: Joi.string().trim().min(1).required(),
        unsettledDecision: Joi.string().trim().min(1).required(),
        category: Joi.string()
          .valid("visual", "timeline", "scope", "budget", "ux")
          .optional(),
      })
    )
    .required(),
  questions: Joi.array()
    .items(
      Joi.object<RawLlmQuestion>({
        priority: Joi.string().valid("Blocker", "High", "Medium").required(),
        text: Joi.string().trim().min(1).required(),
        rationale: Joi.string().trim().min(1).required(),
        relatedTermOrField: Joi.string().trim().allow("", null).optional(),
      })
    )
    .required(),
}).required();
