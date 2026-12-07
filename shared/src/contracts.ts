export type RequirementCategory =
  | "deliverable"
  | "feature"
  | "constraint"
  | "deadline"
  | "responsibility"
  | "scope_limit";

export type RequirementStatus = "Confirmed" | "Unclear" | "Missing";

export type VerificationStatus =
  | "verified"
  | "unverified_quote_flagged"
  | "not_applicable";

export type QuestionPriority = "Blocker" | "High" | "Medium";

export type AuditMode = "ai_verified" | "degraded_fallback";

export type SourceSegment = "original" | "reply";

export type TextOffsets = [number, number];

export type VagueTermCategory =
  | "visual"
  | "timeline"
  | "scope"
  | "budget"
  | "ux";

export interface RequirementItem {
  id: string;
  category: RequirementCategory;
  statement: string;
  status: RequirementStatus;
  citation: string | null;
  verificationStatus: VerificationStatus;
  offsets: TextOffsets | null;
  sourceSegment?: SourceSegment;
  updated?: boolean;
  note?: string;
}

export interface VagueTermFlag {
  id: string;
  term: string;
  matchedText: string;
  category: VagueTermCategory;
  unsettledDecision: string;
  offsets: TextOffsets;
  sourceSegment: SourceSegment;
  source: "lexicon" | "llm" | "both";
}

export type BriefFieldKey =
  | "deliverablesAndPages"
  | "coreFeatures"
  | "contentAndAssets"
  | "deadline"
  | "constraintsAndBudget"
  | "definitionOfDone";

export const BRIEF_FIELD_KEYS: readonly BriefFieldKey[] = [
  "deliverablesAndPages",
  "coreFeatures",
  "contentAndAssets",
  "deadline",
  "constraintsAndBudget",
  "definitionOfDone",
] as const;

export const TO_BE_CONFIRMED = "To be confirmed" as const;

export type BriefFields = Record<BriefFieldKey, string>;

export interface BriefFieldMetaEntry {
  confirmed: boolean;
  updated: boolean;
  supportingRequirementIds: string[];
}

export type BriefFieldMeta = Record<BriefFieldKey, BriefFieldMetaEntry>;

export interface DeliverableItem {
  id: string;
  text: string;
  requirementId: string;
  citation: string;
  offsets: TextOffsets;
  updated?: boolean;
}

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  text: string;
  rationale: string;
  relatedTermOrField?: string;
}

export interface AuditMeta {
  mode: AuditMode;
  verifiedQuotes: number;
  downgradedQuotes: number;
  vagueTermsDetected: number;
  unverifiedDeliverablesBlocked: number;
  processingTimeMs: number;
  fallbackReason?: string;
}

export interface ReviewRequestPayload {
  text: string;
}

export interface ClarifyRequestPayload {
  originalRequest: string;
  clientReply: string;
  previousBriefFields?: Partial<BriefFields>;
}

export interface AuditResponse {
  sourceText: string;
  replyStartOffset: number | null;
  requirements: RequirementItem[];
  vagueTerms: VagueTermFlag[];
  deliverablesChecklist: DeliverableItem[];
  briefFields: BriefFields;
  briefFieldMeta: BriefFieldMeta;
  questions: ClientQuestion[];
  auditMeta: AuditMeta;
}
