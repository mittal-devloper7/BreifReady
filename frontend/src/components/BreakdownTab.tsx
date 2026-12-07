import { useEffect, useMemo, useRef, useState } from "react";
import { Quote, ShieldAlert } from "lucide-react";
import type {
  RequirementItem,
  RequirementStatus,
  TextOffsets,
} from "@briefready/shared";

interface BreakdownTabProps {
  requirements: readonly RequirementItem[];
  highlightedCardId: string | null;
  onHighlightSource: (offsets: TextOffsets, id: string) => void;
}

type StatusFilter = "All" | RequirementStatus;

const STATUS_BADGE_STYLES: Record<RequirementStatus, string> = {
  Confirmed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Unclear: "border-amber-200 bg-amber-50 text-amber-800",
  Missing: "border-slate-200 bg-slate-100 text-slate-700",
};

export function BreakdownTab({
  requirements,
  highlightedCardId,
  onHighlightSource,
}: BreakdownTabProps) {
  const [filter, setFilter] = useState<StatusFilter>("All");
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (highlightedCardId && cardRefs.current[highlightedCardId]) {
      cardRefs.current[highlightedCardId]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [highlightedCardId]);

  const counts = useMemo(() => {
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    for (const req of requirements) {
      if (req.status === "Confirmed") confirmed += 1;
      else if (req.status === "Unclear") unclear += 1;
      else missing += 1;
    }
    return {
      All: requirements.length,
      Confirmed: confirmed,
      Unclear: unclear,
      Missing: missing,
    };
  }, [requirements]);

  const filtered = useMemo(
    () =>
      filter === "All"
        ? requirements
        : requirements.filter((req) => req.status === filter),
    [requirements, filter]
  );

  const filterOptions: StatusFilter[] = ["All", "Confirmed", "Unclear", "Missing"];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter requirements by status">
        {filterOptions.map((option) => {
          const active = filter === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(option)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {option} ({counts[option]})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
          No requirements match the selected &ldquo;{filter}&rdquo; filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((req) => {
            const isHighlighted = highlightedCardId === req.id;
            const hasVerifiedOffsets =
              req.offsets !== null &&
              req.citation !== null &&
              req.verificationStatus === "verified";

            return (
              <article
                key={req.id}
                ref={(el) => {
                  cardRefs.current[req.id] = el;
                }}
                className={`rounded-lg border bg-white p-3.5 transition ${
                  isHighlighted
                    ? "border-indigo-500 ring-2 ring-indigo-200"
                    : "border-slate-200"
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[req.status]}`}
                  >
                    {req.status}
                  </span>

                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 uppercase">
                    {req.category.replace("_", " ")}
                  </span>

                  {req.updated && (
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      Updated
                    </span>
                  )}

                  {req.verificationStatus === "unverified_quote_flagged" && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      Unverified Quote Flagged
                    </span>
                  )}
                </div>

                <p className="text-sm font-medium text-slate-900">
                  {req.statement}
                </p>

                {req.note && (
                  <p className="mt-1 text-xs text-rose-700">{req.note}</p>
                )}

                {hasVerifiedOffsets && req.offsets && req.citation && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onHighlightSource(req.offsets!, req.id)
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-900"
                    >
                      <Quote className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
                      <span>Cite: &quot;{req.citation}&quot;</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
