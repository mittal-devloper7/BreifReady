import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import {
  BRIEF_FIELD_KEYS,
  TO_BE_CONFIRMED,
  type BriefFields,
} from "@briefready/shared";
import { BRIEF_FIELD_LABELS } from "../utils/formatters.js";

interface ClarifyReplyModalProps {
  isOpen: boolean;
  briefFields: BriefFields;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (clientReply: string) => void;
}

const EXAMPLE_REPLY =
  "3 pages: Home, Services, Contact; due Dec 20; I will send copy";

export function ClarifyReplyModal({
  isOpen,
  briefFields,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: ClarifyReplyModalProps) {
  const [replyText, setReplyText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setReplyText("");
    const focusTimer = setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) {
    return null;
  }

  const unresolvedFields = BRIEF_FIELD_KEYS.filter(
    (key) => (briefFields[key]?.trim() || TO_BE_CONFIRMED) === TO_BE_CONFIRMED
  );

  const trimmedLength = replyText.trim().length;
  const canSubmit = !isSubmitting && trimmedLength >= 5 && trimmedLength <= 4000;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) {
      onSubmit(replyText.trim());
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={() => {
        if (!isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clarify-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2
              id="clarify-modal-title"
              className="text-sm font-semibold text-slate-900"
            >
              Add Client Reply (Clarification Loop)
            </h2>
            <p className="text-xs text-slate-500">
              Paste the client&apos;s follow-up message to re-verify and promote
              resolved fields.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close clarification modal"
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
              Currently Unresolved (&ldquo;To be confirmed&rdquo;)
            </div>
            {unresolvedFields.length === 0 ? (
              <p className="text-xs text-emerald-700">
                All 6 scope dimensions are currently filled.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {unresolvedFields.map((key) => (
                  <span
                    key={key}
                    className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900"
                  >
                    {BRIEF_FIELD_LABELS[key]}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="client-reply-textarea"
                className="text-xs font-medium text-slate-700"
              >
                Client Reply Text
              </label>
              <button
                type="button"
                onClick={() => setReplyText(EXAMPLE_REPLY)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Fill Example Reply
              </button>
            </div>
            <textarea
              ref={textareaRef}
              id="client-reply-textarea"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Paste client answers (5–4,000 characters), e.g., '3 pages: Home, Services, Contact; due Dec 20; I will send copy'"
              className="min-h-[120px] w-full resize-y rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Minimum 5 characters</span>
              <span className="font-mono">
                {trimmedLength.toLocaleString()} / 4,000
              </span>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {isSubmitting && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              {isSubmitting
                ? "Re-Verifying..."
                : "Re-Verify with Client Reply"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
