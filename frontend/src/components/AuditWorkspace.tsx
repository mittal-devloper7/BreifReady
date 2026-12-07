import type { KeyboardEvent } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import type {
  AuditResponse,
  BriefFieldKey,
  BriefFields,
  TextOffsets,
} from "@briefready/shared";
import type {
  EditableDeliverable,
  EditableQuestion,
} from "../utils/formatters.js";
import { BreakdownTab } from "./BreakdownTab.js";
import { EditableBriefTab } from "./EditableBriefTab.js";
import { QuestionsTab } from "./QuestionsTab.js";
import { VagueTermsTab } from "./VagueTermsTab.js";

export type WorkspaceTabId = "breakdown" | "vague" | "brief" | "questions";

interface AuditWorkspaceProps {
  audit: AuditResponse;
  activeTab: WorkspaceTabId;
  highlightedCardId: string | null;
  editableDeliverables: readonly EditableDeliverable[];
  editableBriefFields: BriefFields;
  briefEditedFlags: Record<BriefFieldKey, boolean>;
  editableQuestions: readonly EditableQuestion[];
  briefFormat: "plain" | "markdown";
  questionsFormat: "whatsapp" | "email";
  copiedBrief: boolean;
  copiedQuestions: boolean;
  clarifyBanner: string | null;
  onTabChange: (tab: WorkspaceTabId) => void;
  onHighlightSource: (offsets: TextOffsets, id: string) => void;
  onDismissClarifyBanner: () => void;
  onToggleDeliverable: (id: string) => void;
  onUpdateDeliverableText: (id: string, text: string) => void;
  onRemoveDeliverable: (id: string) => void;
  onAddDeliverable: () => void;
  onUpdateBriefField: (key: BriefFieldKey, value: string) => void;
  onBriefFormatChange: (format: "plain" | "markdown") => void;
  onCopyBrief: () => void;
  onUpdateQuestionText: (id: string, text: string) => void;
  onRemoveQuestion: (id: string) => void;
  onAddQuestion: () => void;
  onQuestionsFormatChange: (format: "whatsapp" | "email") => void;
  onCopyQuestions: () => void;
}

export function AuditWorkspace({
  audit,
  activeTab,
  highlightedCardId,
  editableDeliverables,
  editableBriefFields,
  briefEditedFlags,
  editableQuestions,
  briefFormat,
  questionsFormat,
  copiedBrief,
  copiedQuestions,
  clarifyBanner,
  onTabChange,
  onHighlightSource,
  onDismissClarifyBanner,
  onToggleDeliverable,
  onUpdateDeliverableText,
  onRemoveDeliverable,
  onAddDeliverable,
  onUpdateBriefField,
  onBriefFormatChange,
  onCopyBrief,
  onUpdateQuestionText,
  onRemoveQuestion,
  onAddQuestion,
  onQuestionsFormatChange,
  onCopyQuestions,
}: AuditWorkspaceProps) {
  const tabs: Array<{ id: WorkspaceTabId; label: string }> = [
    { id: "breakdown", label: `Breakdown (${audit.requirements.length})` },
    { id: "vague", label: `Vague Terms (${audit.vagueTerms.length})` },
    { id: "brief", label: "Editable Brief" },
    { id: "questions", label: `Questions (${editableQuestions.length})` },
  ];

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex = index;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const targetTab = tabs[nextIndex];
    if (targetTab) {
      onTabChange(targetTab.id);
      document.getElementById(`tab-${targetTab.id}`)?.focus();
    }
  };

  return (
    <section
      aria-label="Audit findings and editable workspace"
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      {audit.auditMeta.mode === "degraded_fallback" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <div>
            <strong>Degraded Fallback Mode:</strong> AI extraction is
            temporarily unavailable. BriefReady is operating in deterministic
            rule-based fallback mode — vague terms and discovery questions are
            still active while deliverables remain locked until verified.
          </div>
        </div>
      )}

      {clarifyBanner && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 border-b border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-indigo-600"
              aria-hidden="true"
            />
            <span>{clarifyBanner}</span>
          </div>
          <button
            type="button"
            onClick={onDismissClarifyBanner}
            aria-label="Dismiss clarification banner"
            className="rounded p-0.5 text-indigo-600 transition hover:bg-indigo-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Audit workspace sections"
        className="flex overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-3 pt-2"
      >
        {tabs.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={`shrink-0 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                isSelected
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        id={`panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="p-4 sm:p-5"
      >
        {activeTab === "breakdown" && (
          <BreakdownTab
            requirements={audit.requirements}
            highlightedCardId={highlightedCardId}
            onHighlightSource={onHighlightSource}
          />
        )}

        {activeTab === "vague" && (
          <VagueTermsTab
            vagueTerms={audit.vagueTerms}
            highlightedCardId={highlightedCardId}
            onHighlightSource={onHighlightSource}
          />
        )}

        {activeTab === "brief" && (
          <EditableBriefTab
            deliverables={editableDeliverables}
            briefFields={editableBriefFields}
            briefFieldMeta={audit.briefFieldMeta}
            briefEditedFlags={briefEditedFlags}
            briefFormat={briefFormat}
            copiedBrief={copiedBrief}
            onToggleDeliverable={onToggleDeliverable}
            onUpdateDeliverableText={onUpdateDeliverableText}
            onRemoveDeliverable={onRemoveDeliverable}
            onAddDeliverable={onAddDeliverable}
            onUpdateBriefField={onUpdateBriefField}
            onBriefFormatChange={onBriefFormatChange}
            onCopyBrief={onCopyBrief}
            onHighlightSource={onHighlightSource}
          />
        )}

        {activeTab === "questions" && (
          <QuestionsTab
            questions={editableQuestions}
            questionsFormat={questionsFormat}
            copiedQuestions={copiedQuestions}
            onUpdateQuestionText={onUpdateQuestionText}
            onRemoveQuestion={onRemoveQuestion}
            onAddQuestion={onAddQuestion}
            onQuestionsFormatChange={onQuestionsFormatChange}
            onCopyQuestions={onCopyQuestions}
          />
        )}
      </div>
    </section>
  );
}
