import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ChevronDown,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SAMPLE_REQUESTS } from "@briefready/shared";
import { detectPii, redactPii } from "../utils/piiDetector.js";

interface RequestInputPanelProps {
  text: string;
  isExpanded: boolean;
  hasAudit: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  onTextChange: (nextText: string) => void;
  onSubmit: () => void;
  onExpand: () => void;
}

const MIN_CHARS = 20;
const MAX_CHARS = 8000;

export function RequestInputPanel({
  text,
  isExpanded,
  hasAudit,
  isLoading,
  errorMessage,
  onTextChange,
  onSubmit,
  onExpand,
}: RequestInputPanelProps) {
  const [piiDismissedForSignature, setPiiDismissedForSignature] = useState<
    string | null
  >(null);

  const piiResult = useMemo(() => detectPii(text), [text]);
  const hasPii = piiResult.hasEmail || piiResult.hasPhone;
  const piiSignature = useMemo(
    () => piiResult.matches.map((m) => `${m.type}:${m.value}`).join("|"),
    [piiResult]
  );

  useEffect(() => {
    if (!hasPii) {
      setPiiDismissedForSignature(null);
    }
  }, [hasPii]);

  const showPiiWarning = hasPii && piiDismissedForSignature !== piiSignature;

  const trimmedLength = text.trim().length;
  const isTooShort = trimmedLength > 0 && trimmedLength < MIN_CHARS;
  const isTooLong = trimmedLength > MAX_CHARS;
  const canSubmit = !isLoading && trimmedLength >= MIN_CHARS && !isTooLong;

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) {
      onSubmit();
    }
  };

  if (hasAudit && !isExpanded) {
    return (
      <section
        aria-label="Active client request summary"
        className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-slate-600">
            <span className="shrink-0 font-medium text-slate-900">
              Audited Input:
            </span>
            <span className="truncate font-mono text-slate-600">
              {text.trim()}
            </span>
            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
              {trimmedLength.toLocaleString()} chars
            </span>
          </div>
          <button
            type="button"
            onClick={onExpand}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Edit Request
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Client request input"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <form onSubmit={handleFormSubmit} className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label
              htmlFor="client-request-input"
              className="block text-sm font-semibold text-slate-900"
            >
              Paste Raw Client Request
            </label>
            <p className="text-xs text-slate-500">
              Paste a WhatsApp message, email, or DM — BriefReady anchors every
              claim to exact source text.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Samples:
            </span>
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onTextChange(sample.text)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          id="client-request-input"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="Paste client message here (20–8,000 characters), e.g., 'Hey, we need a modern website quickly for our café. Keep it simple and mobile-friendly...'"
          className="min-h-[160px] w-full resize-y rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-500">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-slate-600"
              aria-hidden="true"
            />
            <span>
              Transient stateless audit: no database storage, no server logging
              of pasted text, and never auto-sends to clients.
            </span>
          </div>

          <span
            className={`font-mono ${
              isTooLong || isTooShort
                ? "font-medium text-amber-700"
                : "text-slate-500"
            }`}
          >
            {trimmedLength.toLocaleString()} / 8,000 characters
            {isTooShort && " (min 20)"}
            {isTooLong && " (exceeds 8,000 max)"}
          </span>
        </div>

        {showPiiWarning && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <span>
                Detected personal contact info (
                {[
                  piiResult.hasEmail ? "email" : null,
                  piiResult.hasPhone ? "phone" : null,
                ]
                  .filter(Boolean)
                  .join(" & ")}
                ). Redact before auditing if you prefer not to send PII.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onTextChange(redactPii(text))}
                className="rounded-md bg-amber-900 px-2.5 py-1 font-medium text-white transition hover:bg-amber-800"
              >
                Redact Detected PII
              </button>
              <button
                type="button"
                onClick={() => setPiiDismissedForSignature(piiSignature)}
                className="rounded-md border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 transition hover:bg-amber-100"
              >
                Ignore &amp; Keep
              </button>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
          >
            {isLoading && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {isLoading ? "Auditing Request..." : "Review Request"}
          </button>
        </div>
      </form>
    </section>
  );
}
