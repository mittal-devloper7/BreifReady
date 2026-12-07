import { Check, Copy, Lock, Plus, Quote, Trash2 } from "lucide-react";
import {
  BRIEF_FIELD_KEYS,
  TO_BE_CONFIRMED,
  type BriefFieldKey,
  type BriefFieldMeta,
  type BriefFields,
  type TextOffsets,
} from "@briefready/shared";
import {
  BRIEF_FIELD_LABELS,
  type EditableDeliverable,
} from "../utils/formatters.js";

interface EditableBriefTabProps {
  deliverables: readonly EditableDeliverable[];
  briefFields: BriefFields;
  briefFieldMeta: BriefFieldMeta;
  briefEditedFlags: Record<BriefFieldKey, boolean>;
  briefFormat: "plain" | "markdown";
  copiedBrief: boolean;
  onToggleDeliverable: (id: string) => void;
  onUpdateDeliverableText: (id: string, text: string) => void;
  onRemoveDeliverable: (id: string) => void;
  onAddDeliverable: () => void;
  onUpdateBriefField: (key: BriefFieldKey, value: string) => void;
  onBriefFormatChange: (format: "plain" | "markdown") => void;
  onCopyBrief: () => void;
  onHighlightSource: (offsets: TextOffsets, id: string) => void;
}

export function EditableBriefTab({
  deliverables,
  briefFields,
  briefFieldMeta,
  briefEditedFlags,
  briefFormat,
  copiedBrief,
  onToggleDeliverable,
  onUpdateDeliverableText,
  onRemoveDeliverable,
  onAddDeliverable,
  onUpdateBriefField,
  onBriefFormatChange,
  onCopyBrief,
  onHighlightSource,
}: EditableBriefTabProps) {
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
        <Lock
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600"
          aria-hidden="true"
        />
        <span>
          <strong>Confirmed-Only Lock:</strong> Deliverables are populated
          strictly from verified Confirmed citations. Unresolved fields remain{" "}
          <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px]">
            To be confirmed
          </code>
          .
        </span>
      </div>

      {/* Deliverables Checklist */}
      <section aria-label="Confirmed deliverables checklist" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
            Confirmed Deliverables Checklist ({deliverables.length})
          </h3>
          <button
            type="button"
            onClick={onAddDeliverable}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            + Add deliverable
          </button>
        </div>

        {deliverables.length === 0 ? (
          <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-900">
            0 confirmed deliverables found. Unverified assumptions are blocked
            from entering this checklist.
          </div>
        ) : (
          <div className="space-y-2">
            {deliverables.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleDeliverable(item.id)}
                  aria-label={`Toggle deliverable ${idx + 1}`}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900"
                />

                <input
                  type="text"
                  value={item.text}
                  onChange={(e) =>
                    onUpdateDeliverableText(item.id, e.target.value)
                  }
                  aria-label={`Deliverable ${idx + 1}`}
                  placeholder="Specify confirmed deliverable..."
                  className="min-w-[180px] flex-1 rounded border border-slate-200 px-2.5 py-1 text-sm text-slate-900 focus:border-slate-900"
                />

                {item.updated && (
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                    Updated
                  </span>
                )}

                {item.isManual ? (
                  <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    Manual
                  </span>
                ) : (
                  item.offsets &&
                  item.citation && (
                    <button
                      type="button"
                      onClick={() =>
                        onHighlightSource(
                          item.offsets!,
                          item.requirementId ?? item.id
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-900"
                    >
                      <Quote className="h-2.5 w-2.5" aria-hidden="true" />
                      {item.citation}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => onRemoveDeliverable(item.id)}
                  aria-label={`Remove deliverable ${idx + 1}`}
                  className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6 Mandatory Brief Fields */}
      <section aria-label="Project brief dimensions" className="space-y-3">
        <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
          6 Mandatory Brief Fields
        </h3>

        <div className="grid gap-3">
          {BRIEF_FIELD_KEYS.map((key) => {
            const label = BRIEF_FIELD_LABELS[key];
            const value = briefFields[key];
            const meta = briefFieldMeta[key];
            const isEdited = briefEditedFlags[key];
            const isUnresolved =
              value.trim().length === 0 || value.trim() === TO_BE_CONFIRMED;

            return (
              <div
                key={key}
                className="rounded-lg border border-slate-200 bg-white p-3"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={`brief-field-${key}`}
                    className="text-xs font-semibold text-slate-800"
                  >
                    {label}
                  </label>

                  <div className="flex items-center gap-1.5">
                    {meta.updated && !isEdited && (
                      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                        Updated
                      </span>
                    )}
                    {isEdited ? (
                      <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        Edited
                      </span>
                    ) : isUnresolved ? (
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                        To be confirmed
                      </span>
                    ) : (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        Confirmed
                      </span>
                    )}
                  </div>
                </div>

                <input
                  id={`brief-field-${key}`}
                  type="text"
                  value={value}
                  onChange={(e) => onUpdateBriefField(key, e.target.value)}
                  className={`w-full rounded-md border px-2.5 py-1.5 text-sm transition focus:border-slate-900 ${
                    isUnresolved
                      ? "border-amber-200 bg-amber-50/40 text-amber-900"
                      : "border-slate-200 bg-white text-slate-900"
                  }`}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Brief Copy Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
        <div
          className="inline-flex rounded-md border border-slate-200 bg-white p-0.5"
          role="group"
          aria-label="Brief export format"
        >
          <button
            type="button"
            aria-pressed={briefFormat === "plain"}
            onClick={() => onBriefFormatChange("plain")}
            className={`rounded px-2.5 py-1 text-xs font-medium transition ${
              briefFormat === "plain"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Plain Text
          </button>
          <button
            type="button"
            aria-pressed={briefFormat === "markdown"}
            onClick={() => onBriefFormatChange("markdown")}
            className={`rounded px-2.5 py-1 text-xs font-medium transition ${
              briefFormat === "markdown"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Markdown
          </button>
        </div>

        <button
          type="button"
          onClick={onCopyBrief}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
        >
          {copiedBrief ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {copiedBrief ? "Copied!" : "Copy Brief"}
        </button>
      </div>
    </div>
  );
}
