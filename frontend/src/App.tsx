import { useCallback, useState } from "react";
import {
  BRIEF_FIELD_KEYS,
  TO_BE_CONFIRMED,
  type AuditResponse,
  type BriefFieldKey,
  type BriefFields,
  type TextOffsets,
} from "@briefready/shared";
import { AuditWorkspace, type WorkspaceTabId } from "./components/AuditWorkspace.js";
import { ClarifyReplyModal } from "./components/ClarifyReplyModal.js";
import { HeaderBar } from "./components/HeaderBar.js";
import { RequestInputPanel } from "./components/RequestInputPanel.js";
import { SourceTextPane } from "./components/SourceTextPane.js";
import {
  ApiClientError,
  clarifyRequest,
  reviewRequest,
} from "./utils/apiClient.js";
import { copyToClipboard } from "./utils/clipboard.js";
import {
  formatBriefOutput,
  formatQuestionsOutput,
  type EditableDeliverable,
  type EditableQuestion,
} from "./utils/formatters.js";

function createEmptyBriefFields(): BriefFields {
  return {
    deliverablesAndPages: TO_BE_CONFIRMED,
    coreFeatures: TO_BE_CONFIRMED,
    contentAndAssets: TO_BE_CONFIRMED,
    deadline: TO_BE_CONFIRMED,
    constraintsAndBudget: TO_BE_CONFIRMED,
    definitionOfDone: TO_BE_CONFIRMED,
  };
}

function createEmptyEditedFlags(): Record<BriefFieldKey, boolean> {
  return {
    deliverablesAndPages: false,
    coreFeatures: false,
    contentAndAssets: false,
    deadline: false,
    constraintsAndBudget: false,
    definitionOfDone: false,
  };
}

function mapDeliverablesFromAudit(
  audit: AuditResponse
): EditableDeliverable[] {
  return audit.deliverablesChecklist.map((item) => ({
    id: item.id,
    text: item.text,
    checked: true,
    requirementId: item.requirementId,
    citation: item.citation,
    offsets: item.offsets,
    updated: item.updated,
    isManual: false,
  }));
}

function mapQuestionsFromAudit(audit: AuditResponse): EditableQuestion[] {
  return audit.questions.map((q) => ({
    id: q.id,
    priority: q.priority,
    text: q.text,
    rationale: q.rationale,
    relatedTermOrField: q.relatedTermOrField,
  }));
}

export function App() {
  const [inputText, setInputText] = useState("");
  const [isInputExpanded, setIsInputExpanded] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>("breakdown");
  const [activeTarget, setActiveTarget] = useState<{
    offsets: TextOffsets;
    id: string;
    nonce: number;
  } | null>(null);
  const [highlightedCardId, setHighlightedCardId] = useState<string | null>(
    null
  );

  const [editableBriefFields, setEditableBriefFields] = useState<BriefFields>(
    createEmptyBriefFields
  );
  const [briefEditedFlags, setBriefEditedFlags] = useState<
    Record<BriefFieldKey, boolean>
  >(createEmptyEditedFlags);
  const [editableDeliverables, setEditableDeliverables] = useState<
    EditableDeliverable[]
  >([]);
  const [editableQuestions, setEditableQuestions] = useState<
    EditableQuestion[]
  >([]);

  const [briefFormat, setBriefFormat] = useState<"plain" | "markdown">(
    "markdown"
  );
  const [questionsFormat, setQuestionsFormat] = useState<"whatsapp" | "email">(
    "whatsapp"
  );
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  const [isClarifyOpen, setIsClarifyOpen] = useState(false);
  const [isClarifying, setIsClarifying] = useState(false);
  const [clarifyError, setClarifyError] = useState<string | null>(null);
  const [clarifyBanner, setClarifyBanner] = useState<string | null>(null);

  const handleReviewSubmit = async () => {
    const trimmed = inputText.trim();
    if (trimmed.length < 20) {
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setClarifyBanner(null);

    try {
      const response = await reviewRequest({ text: trimmed });
      setAudit(response);
      setEditableBriefFields({ ...response.briefFields });
      setBriefEditedFlags(createEmptyEditedFlags());
      setEditableDeliverables(mapDeliverablesFromAudit(response));
      setEditableQuestions(mapQuestionsFromAudit(response));
      setActiveTab("breakdown");
      setActiveTarget(null);
      setHighlightedCardId(null);
      setIsInputExpanded(false);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Unable to complete the brief review. Please try again.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClarifySubmit = async (clientReply: string) => {
    if (!audit) {
      return;
    }

    setIsClarifying(true);
    setClarifyError(null);

    try {
      const nextAudit = await clarifyRequest({
        originalRequest: inputText.trim(),
        clientReply,
        previousBriefFields: editableBriefFields,
      });

      const nextBriefFields = { ...nextAudit.briefFields };
      const nextEditedFlags = { ...briefEditedFlags };
      let promotedCount = 0;

      for (const key of BRIEF_FIELD_KEYS) {
        const meta = nextAudit.briefFieldMeta[key];
        if (meta.confirmed && meta.updated) {
          nextBriefFields[key] = nextAudit.briefFields[key];
          nextEditedFlags[key] = false;
          promotedCount += 1;
        } else if (briefEditedFlags[key]) {
          // Preserve manual user edits on fields not newly confirmed by reply
          nextBriefFields[key] = editableBriefFields[key];
        }
      }

      const manualDeliverables = editableDeliverables.filter((d) => d.isManual);
      const mergedDeliverables = [
        ...mapDeliverablesFromAudit(nextAudit),
        ...manualDeliverables,
      ];

      setAudit(nextAudit);
      setEditableBriefFields(nextBriefFields);
      setBriefEditedFlags(nextEditedFlags);
      setEditableDeliverables(mergedDeliverables);
      setEditableQuestions(mapQuestionsFromAudit(nextAudit));
      setActiveTarget(null);
      setHighlightedCardId(null);
      setIsClarifyOpen(false);
      setActiveTab("brief");
      setClarifyBanner(
        promotedCount > 0
          ? `Clarification applied: ${promotedCount} field(s) promoted to Confirmed.`
          : "Clarification re-audit completed."
      );
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Unable to process client reply. Please try again.";
      setClarifyError(msg);
    } finally {
      setIsClarifying(false);
    }
  };

  const handleHighlightSource = useCallback(
    (offsets: TextOffsets, id: string) => {
      setHighlightedCardId(id);
      setActiveTarget({ offsets, id, nonce: Date.now() });
    },
    []
  );

  const handleSelectFromSource = useCallback(
    (linkedIds: string[]) => {
      if (!audit || linkedIds.length === 0) {
        return;
      }

      const reqMatch = audit.requirements.find((r) =>
        linkedIds.includes(r.id)
      );
      if (reqMatch && reqMatch.offsets) {
        setActiveTab("breakdown");
        setHighlightedCardId(reqMatch.id);
        setActiveTarget({
          offsets: reqMatch.offsets,
          id: reqMatch.id,
          nonce: Date.now(),
        });
        return;
      }

      const vtMatch = audit.vagueTerms.find((vt) => linkedIds.includes(vt.id));
      if (vtMatch) {
        setActiveTab("vague");
        setHighlightedCardId(vtMatch.id);
        setActiveTarget({
          offsets: vtMatch.offsets,
          id: vtMatch.id,
          nonce: Date.now(),
        });
      }
    },
    [audit]
  );

  const handleCopyBrief = async () => {
    const output = formatBriefOutput(
      editableBriefFields,
      editableDeliverables,
      briefFormat
    );
    const copied = await copyToClipboard(output);
    if (copied) {
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 1800);
    }
  };

  const handleCopyQuestions = async () => {
    const output = formatQuestionsOutput(editableQuestions, questionsFormat);
    const copied = await copyToClipboard(output);
    if (copied) {
      setCopiedQuestions(true);
      setTimeout(() => setCopiedQuestions(false), 1800);
    }
  };

  const handleNewRequest = () => {
    setAudit(null);
    setInputText("");
    setIsInputExpanded(true);
    setErrorMessage(null);
    setClarifyBanner(null);
    setActiveTarget(null);
    setHighlightedCardId(null);
    setEditableBriefFields(createEmptyBriefFields());
    setBriefEditedFlags(createEmptyEditedFlags());
    setEditableDeliverables([]);
    setEditableQuestions([]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderBar
        mode={audit?.auditMeta.mode ?? null}
        hasAudit={audit !== null}
        copiedBrief={copiedBrief}
        copiedQuestions={copiedQuestions}
        onOpenClarify={() => {
          setClarifyError(null);
          setIsClarifyOpen(true);
        }}
        onCopyBrief={() => void handleCopyBrief()}
        onCopyQuestions={() => void handleCopyQuestions()}
        onNewRequest={handleNewRequest}
      />

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
        <RequestInputPanel
          text={inputText}
          isExpanded={isInputExpanded}
          hasAudit={audit !== null}
          isLoading={isLoading}
          errorMessage={errorMessage}
          onTextChange={setInputText}
          onSubmit={() => void handleReviewSubmit()}
          onExpand={() => setIsInputExpanded(true)}
        />

        {audit && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <SourceTextPane
                audit={audit}
                activeTarget={activeTarget}
                onSelectFromSource={handleSelectFromSource}
              />
            </div>

            <div className="lg:col-span-7">
              <AuditWorkspace
                audit={audit}
                activeTab={activeTab}
                highlightedCardId={highlightedCardId}
                editableDeliverables={editableDeliverables}
                editableBriefFields={editableBriefFields}
                briefEditedFlags={briefEditedFlags}
                editableQuestions={editableQuestions}
                briefFormat={briefFormat}
                questionsFormat={questionsFormat}
                copiedBrief={copiedBrief}
                copiedQuestions={copiedQuestions}
                clarifyBanner={clarifyBanner}
                onTabChange={setActiveTab}
                onHighlightSource={handleHighlightSource}
                onDismissClarifyBanner={() => setClarifyBanner(null)}
                onToggleDeliverable={(id) =>
                  setEditableDeliverables((prev) =>
                    prev.map((d) =>
                      d.id === id ? { ...d, checked: !d.checked } : d
                    )
                  )
                }
                onUpdateDeliverableText={(id, text) =>
                  setEditableDeliverables((prev) =>
                    prev.map((d) => (d.id === id ? { ...d, text } : d))
                  )
                }
                onRemoveDeliverable={(id) =>
                  setEditableDeliverables((prev) =>
                    prev.filter((d) => d.id !== id)
                  )
                }
                onAddDeliverable={() =>
                  setEditableDeliverables((prev) => [
                    ...prev,
                    {
                      id: `manual-del-${Date.now()}`,
                      text: "",
                      checked: true,
                      isManual: true,
                    },
                  ])
                }
                onUpdateBriefField={(key, value) => {
                  setEditableBriefFields((prev) => ({ ...prev, [key]: value }));
                  setBriefEditedFlags((prev) => ({ ...prev, [key]: true }));
                }}
                onBriefFormatChange={setBriefFormat}
                onCopyBrief={() => void handleCopyBrief()}
                onUpdateQuestionText={(id, text) =>
                  setEditableQuestions((prev) =>
                    prev.map((q) => (q.id === id ? { ...q, text } : q))
                  )
                }
                onRemoveQuestion={(id) =>
                  setEditableQuestions((prev) =>
                    prev.filter((q) => q.id !== id)
                  )
                }
                onAddQuestion={() =>
                  setEditableQuestions((prev) =>
                    prev.length >= 7
                      ? prev
                      : [
                          ...prev,
                          {
                            id: `manual-q-${Date.now()}`,
                            priority: "High",
                            text: "",
                            rationale: "Added manually during scope review.",
                          },
                        ]
                  )
                }
                onQuestionsFormatChange={setQuestionsFormat}
                onCopyQuestions={() => void handleCopyQuestions()}
              />
            </div>
          </div>
        )}
      </main>

      <ClarifyReplyModal
        isOpen={isClarifyOpen}
        briefFields={editableBriefFields}
        isSubmitting={isClarifying}
        errorMessage={clarifyError}
        onClose={() => setIsClarifyOpen(false)}
        onSubmit={(reply) => void handleClarifySubmit(reply)}
      />

      <div role="status" aria-live="polite" className="sr-only">
        {copiedBrief
          ? "Brief copied to clipboard."
          : copiedQuestions
            ? "Questions copied to clipboard."
            : ""}
      </div>
    </div>
  );
}

export default App;
