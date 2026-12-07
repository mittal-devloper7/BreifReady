import { Check, Copy, MessageSquarePlus, RotateCcw } from "lucide-react";
import type { AuditMode } from "@briefready/shared";

interface HeaderBarProps {
  mode: AuditMode | null;
  hasAudit: boolean;
  copiedBrief: boolean;
  copiedQuestions: boolean;
  onOpenClarify: () => void;
  onCopyBrief: () => void;
  onCopyQuestions: () => void;
  onNewRequest: () => void;
}

export function HeaderBar({
  mode,
  hasAudit,
  copiedBrief,
  copiedQuestions,
  onOpenClarify,
  onCopyBrief,
  onCopyQuestions,
  onNewRequest,
}: HeaderBarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                BriefReady
              </h1>
              {hasAudit && mode === "ai_verified" && (
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                  AI Verified
                </span>
              )}
              {hasAudit && mode === "degraded_fallback" && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                  Degraded Mode
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Evidence-Grounded Project Brief Auditor
            </p>
          </div>
        </div>

        {hasAudit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenClarify}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-slate-800"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
              + Add Client Reply
            </button>

            <button
              type="button"
              onClick={onCopyBrief}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {copiedBrief ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              )}
              {copiedBrief ? "Copied!" : "Copy Brief"}
            </button>

            <button
              type="button"
              onClick={onCopyQuestions}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {copiedQuestions ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              )}
              {copiedQuestions ? "Copied!" : "Copy Qs"}
            </button>

            <button
              type="button"
              onClick={onNewRequest}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              New Request
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
