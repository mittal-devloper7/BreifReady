import { useEffect, useMemo, useRef } from "react";
import { AlertCircle, CheckCircle2, Lock, ShieldAlert } from "lucide-react";
import type { AuditResponse, TextOffsets } from "@briefready/shared";
import {
  buildHighlightSegments,
  type HighlightSegment,
} from "../utils/highlightSegments.js";

interface SourceTextPaneProps {
  audit: AuditResponse;
  activeTarget: { offsets: TextOffsets; id: string; nonce: number } | null;
  onSelectFromSource: (linkedIds: string[]) => void;
}

const CLARIFY_SEPARATOR = "\n\n--- Client Reply ---\n";

function splitAtOffset(
  segments: HighlightSegment[],
  splitIndex: number
): { before: HighlightSegment[]; after: HighlightSegment[] } {
  const before: HighlightSegment[] = [];
  const after: HighlightSegment[] = [];

  for (const seg of segments) {
    if (seg.end <= splitIndex) {
      before.push(seg);
    } else if (seg.start >= splitIndex) {
      after.push(seg);
    } else {
      const cut = splitIndex - seg.start;
      before.push({
        ...seg,
        text: seg.text.slice(0, cut),
        end: splitIndex,
      });
      after.push({
        ...seg,
        text: seg.text.slice(cut),
        start: splitIndex,
      });
    }
  }

  return { before, after };
}

export function SourceTextPane({
  audit,
  activeTarget,
  onSelectFromSource,
}: SourceTextPaneProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  const segments = useMemo(
    () =>
      buildHighlightSegments(
        audit.sourceText,
        audit.requirements,
        audit.vagueTerms,
        activeTarget
      ),
    [audit.sourceText, audit.requirements, audit.vagueTerms, activeTarget]
  );

  useEffect(() => {
    if (activeTarget && activeRef.current) {
      activeRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeTarget]);

  const replySplit = useMemo(() => {
    if (audit.replyStartOffset === null) {
      return null;
    }

    const sepStart = audit.replyStartOffset - CLARIFY_SEPARATOR.length;
    const hasCanonicalSep =
      sepStart >= 0 &&
      audit.sourceText.slice(sepStart, audit.replyStartOffset) ===
        CLARIFY_SEPARATOR;

    if (hasCanonicalSep) {
      const firstSplit = splitAtOffset(segments, sepStart);
      const secondSplit = splitAtOffset(
        firstSplit.after,
        audit.replyStartOffset
      );
      return {
        originalSegments: firstSplit.before,
        replySegments: secondSplit.after,
      };
    }

    const fallbackSplit = splitAtOffset(segments, audit.replyStartOffset);
    return {
      originalSegments: fallbackSplit.before,
      replySegments: fallbackSplit.after,
    };
  }, [audit.replyStartOffset, audit.sourceText, segments]);

  let assignedActiveRef = false;

  const renderSegments = (list: HighlightSegment[]) =>
    list.map((seg) => {
      const key = `${seg.start}-${seg.end}-${seg.kind}`;
      if (seg.kind === "plain" && !seg.isActive) {
        return <span key={key}>{seg.text}</span>;
      }

      const shouldAttachRef = seg.isActive && !assignedActiveRef;
      if (shouldAttachRef) {
        assignedActiveRef = true;
      }

      const styleClasses = seg.isActive
        ? "bg-indigo-100 text-slate-950 ring-2 ring-indigo-600 rounded-xs px-0.5 highlight-active-pulse"
        : seg.kind === "confirmed"
          ? "bg-emerald-100/90 border-b-2 border-emerald-500 text-slate-900 rounded-xs px-0.5 hover:bg-emerald-200/80"
          : "bg-amber-100/90 border-b-2 border-dashed border-amber-500 text-slate-900 rounded-xs px-0.5 hover:bg-amber-200/80";

      return (
        <button
          key={key}
          ref={shouldAttachRef ? activeRef : undefined}
          type="button"
          data-active={seg.isActive ? "true" : "false"}
          data-segment-kind={seg.kind}
          onClick={() => onSelectFromSource(seg.linkedIds)}
          title={
            seg.kind === "confirmed"
              ? "Verified Confirmed citation — click to inspect"
              : "Unclear or vague phrase — click to inspect"
          }
          className={`inline cursor-pointer text-left align-baseline transition ${styleClasses}`}
        >
          {seg.text}
        </button>
      );
    });

  const { auditMeta } = audit;

  return (
    <aside
      aria-label="Original client text pane"
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3">
        <h2 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
          Original Client Text (Read-Only)
        </h2>
        <div className="flex items-center gap-2 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-100/90 px-1.5 py-0.5 text-emerald-900">
            Confirmed
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-dashed border-amber-400 bg-amber-100/90 px-1.5 py-0.5 text-amber-900">
            Unclear / Vague
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="font-mono text-sm leading-7 whitespace-pre-wrap text-slate-800">
          {replySplit ? (
            <>
              <div>{renderSegments(replySplit.originalSegments)}</div>
              <div className="my-4 flex items-center gap-2 font-sans">
                <div className="h-px flex-1 bg-indigo-200" />
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-indigo-700 uppercase">
                  Client Reply
                </span>
                <div className="h-px flex-1 bg-indigo-200" />
              </div>
              <div>{renderSegments(replySplit.replySegments)}</div>
            </>
          ) : (
            renderSegments(segments)
          )}
        </div>
      </div>

      <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
        <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
          Verification Audit Summary
        </h3>
        <div className="space-y-1.5 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-3.5 w-3.5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <span>
              <strong>{auditMeta.verifiedQuotes}</strong> verified citations
              exact-matched to source offsets
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Lock
              className="h-3.5 w-3.5 shrink-0 text-slate-600"
              aria-hidden="true"
            />
            <span>
              0 unverified assumptions permitted in deliverables
            </span>
          </div>

          {auditMeta.downgradedQuotes > 0 && (
            <div className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 font-medium text-rose-800">
              <ShieldAlert
                className="h-3.5 w-3.5 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>
                {auditMeta.downgradedQuotes} unverified quote(s) auto-downgraded
                out of Confirmed
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <AlertCircle className="h-3 w-3 text-amber-600" aria-hidden="true" />
              {auditMeta.vagueTermsDetected} vague terms flagged
            </span>
            <span className="font-mono">{auditMeta.processingTimeMs} ms</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
