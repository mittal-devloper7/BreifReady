import { useEffect, useRef } from "react";
import { Crosshair } from "lucide-react";
import type { TextOffsets, VagueTermFlag } from "@briefready/shared";

interface VagueTermsTabProps {
  vagueTerms: readonly VagueTermFlag[];
  highlightedCardId: string | null;
  onHighlightSource: (offsets: TextOffsets, id: string) => void;
}

const SOURCE_LABEL: Record<VagueTermFlag["source"], string> = {
  lexicon: "Lexicon",
  llm: "AI",
  both: "Lexicon + AI",
};

export function VagueTermsTab({
  vagueTerms,
  highlightedCardId,
  onHighlightSource,
}: VagueTermsTabProps) {
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (highlightedCardId && cardRefs.current[highlightedCardId]) {
      cardRefs.current[highlightedCardId]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [highlightedCardId]);

  if (vagueTerms.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
        No vague or subjective terms detected in this client message.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {vagueTerms.map((vt) => {
        const isHighlighted = highlightedCardId === vt.id;

        return (
          <article
            key={vt.id}
            ref={(el) => {
              cardRefs.current[vt.id] = el;
            }}
            className={`rounded-lg border bg-white p-3.5 transition ${
              isHighlighted
                ? "border-indigo-500 ring-2 ring-indigo-200"
                : "border-slate-200"
            }`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-xs font-semibold text-amber-900">
                  &ldquo;{vt.matchedText}&rdquo;
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 uppercase">
                  {vt.category}
                </span>
                <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {SOURCE_LABEL[vt.source]}
                </span>
                {vt.sourceSegment === "reply" && (
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                    Reply
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => onHighlightSource(vt.offsets, vt.id)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-900"
              >
                <Crosshair className="h-3 w-3" aria-hidden="true" />
                Highlight in Source
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-700">
              {vt.unsettledDecision}
            </p>
          </article>
        );
      })}
    </div>
  );
}
