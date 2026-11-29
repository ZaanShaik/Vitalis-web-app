import React from "react";
import { AlertTriangle, Check, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import {
  CharcoalHeroCard,
  EmergencyAlertBanner,
  FormattedHealthText,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "../components/VitalisUi";
import { useVitalis } from "../store/VitalisContext";
import type { LabFlag } from "../types/vitalis";

const LAB_FLAGS: LabFlag[] = ["NORMAL", "HIGH", "LOW", "ABNORMAL", "UNKNOWN"];

export const ReportVerificationScreen: React.FC = () => {
  const {
    uploadState,
    updateDraftMetadata,
    updateBiomarkerDraft,
    addBlankBiomarkerRow,
    removeBiomarkerRow,
    confirmAndSaveVerifiedReport,
    discardPendingVerification,
  } = useVitalis();

  if (uploadState.status !== "verification") return null;

  const { pendingFile, draft, editableBiomarkers } = uploadState;
  const isImage = pendingFile.mimeType.startsWith("image/");

  return (
    <div className="min-h-screen vitalis-ambient-backdrop px-4 py-6 sm:py-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <SectionKicker>Mandatory Human-in-the-Loop Verification</SectionKicker>
            <h1 className="mt-1 text-2xl font-extrabold text-[#171E19]">
              Verify Extracted Lab Values
            </h1>
            <p className="text-xs text-[#56645C]">
              Compare every value against your original document ({pendingFile.fileName}) before
              saving.
            </p>
          </div>
          <VitalisSecondaryButton icon={<X className="h-4 w-4" />} onClick={discardPendingVerification}>
            Discard Draft
          </VitalisSecondaryButton>
        </div>

        {draft.urgentNotice ? (
          <EmergencyAlertBanner
            title="Potentially Urgent Result Highlighted"
            guidance={draft.urgentNotice}
          />
        ) : null}

        <CharcoalHeroCard className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-center">
          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center gap-2 text-[#B7C6C2]">
              <ShieldCheck className="h-4 w-4 text-[#CA0013]" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Source Document Preview
              </span>
            </div>
            <div className="text-sm font-extrabold text-white">{pendingFile.fileName}</div>
            <p className="text-xs text-[#B7C6C2]">
              Verify test names, numbers, units, and printed lab reference ranges carefully. Highlighted
              amber cards indicate uncertain or blurry fields.
            </p>
          </div>
          <div className="flex justify-end">
            {isImage ? (
              <img
                src={pendingFile.dataUrl}
                alt={pendingFile.fileName}
                className="max-h-32 rounded-xl border border-white/20 object-contain bg-black/30"
              />
            ) : (
              <div className="rounded-xl border border-white/20 bg-[#212B24] px-4 py-3 text-xs font-bold text-[#B7C6C2]">
                PDF Attached ({Math.max(1, Math.round(pendingFile.sizeBytes / 1024))} KB)
              </div>
            )}
          </div>
        </CharcoalHeroCard>

        {/* Report Metadata */}
        <SophisticatedCard className="space-y-4">
          <SectionKicker>1. Report Metadata</SectionKicker>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Report Title</span>
              <input
                type="text"
                value={draft.reportTitle}
                onChange={(e) =>
                  updateDraftMetadata(e.target.value, draft.reportDateIso, draft.labSource)
                }
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Report Date</span>
              <input
                type="date"
                value={draft.reportDateIso}
                onChange={(e) =>
                  updateDraftMetadata(draft.reportTitle, e.target.value, draft.labSource)
                }
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Laboratory / Clinic</span>
              <input
                type="text"
                value={draft.labSource}
                onChange={(e) =>
                  updateDraftMetadata(draft.reportTitle, draft.reportDateIso, e.target.value)
                }
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm text-[#171E19]"
              />
            </label>
          </div>

          {draft.summarySimple ? (
            <div className="rounded-2xl bg-[#EEEBE3]/65 p-3.5">
              <div className="text-xs font-extrabold text-[#56645C] mb-1">AI Plain-Language Summary</div>
              <FormattedHealthText text={draft.summarySimple} />
            </div>
          ) : null}

          {draft.unreadableNotes ? (
            <div className="rounded-xl border border-[#B46A00]/35 bg-[#F8EEDB] p-3 text-xs text-[#754400]">
              <div className="font-extrabold">AI Uncertainty / Unreadable Notes</div>
              <p className="mt-1 whitespace-pre-line">{draft.unreadableNotes}</p>
            </div>
          ) : null}
        </SophisticatedCard>

        {/* Editable Biomarkers */}
        <SophisticatedCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <SectionKicker>2. Extracted Biomarkers ({editableBiomarkers.length})</SectionKicker>
              <h2 className="text-lg font-extrabold text-[#171E19]">
                Edit or Add Biomarker Rows
              </h2>
            </div>
            <VitalisSecondaryButton icon={<Plus className="h-3.5 w-3.5" />} onClick={addBlankBiomarkerRow}>
              Add Biomarker Row
            </VitalisSecondaryButton>
          </div>

          <div className="space-y-3">
            {editableBiomarkers.map((bm, idx) => (
              <div
                key={bm.localId}
                className={`rounded-2xl border p-4 space-y-3 ${
                  bm.isUncertain
                    ? "border-[#B46A00]/50 bg-[#F8EEDB]/45"
                    : "border-[#B7C6C2]/40 bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-[#56645C] tabular-nums">
                      Test #{idx + 1}
                    </span>
                    {bm.isUncertain ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#754400]">
                        <AlertTriangle className="h-3.5 w-3.5 text-[#B46A00]" />
                        Needs double-check
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBiomarkerRow(bm.localId)}
                    aria-label="Remove biomarker row"
                    className="rounded-lg p-1.5 text-[#56645C] hover:bg-[#FCE6E8] hover:text-[#CA0013]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {bm.uncertaintyNote ? (
                  <p className="text-xs font-semibold text-[#754400]">{bm.uncertaintyNote}</p>
                ) : null}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-bold text-[#56645C]">Test Name</span>
                    <input
                      type="text"
                      value={bm.testName}
                      onChange={(e) =>
                        updateBiomarkerDraft({ ...bm, testName: e.target.value })
                      }
                      placeholder="e.g., LDL Cholesterol"
                      className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19]"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-[#56645C]">Result Value</span>
                    <input
                      type="text"
                      value={bm.valueText}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const num = Number(raw);
                        updateBiomarkerDraft({
                          ...bm,
                          valueText: raw,
                          numericValue: raw.trim() && !Number.isNaN(num) ? num : null,
                        });
                      }}
                      placeholder="3.2"
                      className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-[#56645C]">Unit</span>
                    <input
                      type="text"
                      value={bm.unit}
                      onChange={(e) => updateBiomarkerDraft({ ...bm, unit: e.target.value })}
                      placeholder="mmol/L"
                      className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm text-[#171E19]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-bold text-[#56645C]">
                      Printed Reference Range
                    </span>
                    <input
                      type="text"
                      value={bm.referenceRangeText}
                      onChange={(e) =>
                        updateBiomarkerDraft({ ...bm, referenceRangeText: e.target.value })
                      }
                      placeholder="e.g., < 3.0 mmol/L"
                      className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-xs font-semibold text-[#171E19]"
                    />
                  </label>

                  <div>
                    <span className="text-xs font-bold text-[#56645C]">Lab Flag</span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {LAB_FLAGS.map((flag) => (
                        <SelectableChip
                          key={flag}
                          label={flag}
                          selected={bm.labFlag === flag}
                          onClick={() => updateBiomarkerDraft({ ...bm, labFlag: flag })}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </SophisticatedCard>

        <div className="flex flex-wrap items-center justify-end gap-3 pb-6">
          <VitalisSecondaryButton onClick={discardPendingVerification}>
            Cancel
          </VitalisSecondaryButton>
          <VitalisPrimaryButton
            icon={<Check className="h-4 w-4" />}
            onClick={confirmAndSaveVerifiedReport}
          >
            Confirm & Save Verified Report
          </VitalisPrimaryButton>
        </div>
      </div>
    </div>
  );
};
