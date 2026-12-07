import { useMemo } from "react";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import type { QuestionPriority } from "@briefready/shared";
import {
  formatQuestionsOutput,
  type EditableQuestion,
} from "../utils/formatters.js";

interface QuestionsTabProps {
  questions: readonly EditableQuestion[];
  questionsFormat: "whatsapp" | "email";
  copiedQuestions: boolean;
  onUpdateQuestionText: (id: string, text: string) => void;
  onRemoveQuestion: (id: string) => void;
  onAddQuestion: () => void;
  onQuestionsFormatChange: (format: "whatsapp" | "email") => void;
  onCopyQuestions: () => void;
}

const PRIORITY_STYLES: Record<QuestionPriority, string> = {
  Blocker: "border-rose-200 bg-rose-50 text-rose-800",
  High: "border-amber-200 bg-amber-50 text-amber-800",
  Medium: "border-slate-200 bg-slate-100 text-slate-700",
};

const MAX_QUESTIONS = 7;

export function QuestionsTab({
  questions,
  questionsFormat,
  copiedQuestions,
  onUpdateQuestionText,
  onRemoveQuestion,
  onAddQuestion,
  onQuestionsFormatChange,
  onCopyQuestions,
}: QuestionsTabProps) {
  const formattedPreview = useMemo(
    () => formatQuestionsOutput(questions, questionsFormat),
    [questions, questionsFormat]
  );

  const atCap = questions.length >= MAX_QUESTIONS;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">
          Showing <strong>{questions.length}</strong> prioritised questions
          (strict max 7, Blocker-ranked).
        </p>

        <button
          type="button"
          onClick={onAddQuestion}
          disabled={atCap}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {atCap ? "Max 7 reached" : "+ Add question"}
        </button>
      </div>

      <div className="space-y-2.5">
        {questions.map((q, idx) => (
          <div
            key={q.id}
            className="rounded-lg border border-slate-200 bg-white p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-slate-400">
                  #{idx + 1}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLES[q.priority]}`}
                >
                  {q.priority}
                </span>
                {q.relatedTermOrField && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                    {q.relatedTermOrField}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => onRemoveQuestion(q.id)}
                aria-label={`Remove question ${idx + 1}`}
                className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <input
              type="text"
              value={q.text}
              onChange={(e) => onUpdateQuestionText(q.id, e.target.value)}
              aria-label={`Question ${idx + 1}`}
              placeholder="Write clarification question..."
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900"
            />

            {q.rationale && (
              <p className="mt-1.5 text-[11px] text-slate-500">{q.rationale}</p>
            )}
          </div>
        ))}
      </div>

      {/* Channel Format Toggle & Preview */}
      <section
        aria-label="Client message preview and copy controls"
        className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex rounded-md border border-slate-200 bg-white p-0.5"
            role="group"
            aria-label="Question message format"
          >
            <button
              type="button"
              aria-pressed={questionsFormat === "whatsapp"}
              onClick={() => onQuestionsFormatChange("whatsapp")}
              className={`rounded px-3 py-1 text-xs font-medium transition ${
                questionsFormat === "whatsapp"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              WhatsApp
            </button>
            <button
              type="button"
              aria-pressed={questionsFormat === "email"}
              onClick={() => onQuestionsFormatChange("email")}
              className={`rounded px-3 py-1 text-xs font-medium transition ${
                questionsFormat === "email"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Email
            </button>
          </div>

          <button
            type="button"
            onClick={onCopyQuestions}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
          >
            {copiedQuestions ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedQuestions ? "Copied!" : "Copy Questions"}
          </button>
        </div>

        <pre
          aria-label="Formatted questions preview"
          className="max-h-60 overflow-y-auto rounded-md border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-slate-800"
        >
          {formattedPreview}
        </pre>
      </section>
    </div>
  );
}
