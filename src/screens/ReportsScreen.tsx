import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Eye,
  FileText,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  CharcoalHeroCard,
  ClinicalStatusBadge,
  ClinicalTrendCanvas,
  ConfirmDeleteDialog,
  EmptyStateCard,
  FormattedHealthText,
  GeminiConnectionBadge,
  MedicalSafetyFooter,
  ScreenDisplayHeader,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
  type TrendPoint,
} from "../components/VitalisUi";
import { useVitalis } from "../store/VitalisContext";
import type { MedicalReport } from "../types/vitalis";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";

export const ReportsScreen: React.FC = () => {
  const {
    state,
    isOnline,
    uploadState,
    reportsFilter,
    setReportsFilter,
    focusedBiomarkerName,
    setFocusedBiomarkerName,
    processSelectedFile,
    retryFailedExtraction,
    startManualVerificationFromFile,
    discardPendingVerification,
    deleteReport,
    openDocumentPreview,
  } = useVitalis();

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [detailModeByReport, setDetailModeByReport] = useState<Record<number, "simple" | "detailed">>({});
  const [selectedTestName, setSelectedTestName] = useState<string>("");
  const [deleteTarget, setDeleteTarget] = useState<MedicalReport | null>(null);

  const { reports, biomarkers, profile } = state;

  const flaggedBiomarkers = useMemo(
    () => biomarkers.filter((b) => b.labFlag !== "NORMAL"),
    [biomarkers]
  );

  const flaggedReportIds = useMemo(
    () => new Set(flaggedBiomarkers.map((b) => b.reportId)),
    [flaggedBiomarkers]
  );

  const displayedReports = useMemo(
    () => (reportsFilter === "flagged" ? reports.filter((r) => flaggedReportIds.has(r.id)) : reports),
    [flaggedReportIds, reports, reportsFilter]
  );

  const uniqueNumericTests = useMemo(() => {
    const names = Array.from(
      new Set(biomarkers.filter((b) => b.numericValue !== null).map((b) => b.testName))
    );
    return names;
  }, [biomarkers]);

  useEffect(() => {
    if (focusedBiomarkerName && uniqueNumericTests.includes(focusedBiomarkerName)) {
      setSelectedTestName(focusedBiomarkerName);
      setFocusedBiomarkerName(null);
      return;
    }
    if (reportsFilter === "flagged") {
      const firstFlaggedNumeric = flaggedBiomarkers.find(
        (b) => b.numericValue !== null && uniqueNumericTests.includes(b.testName)
      );
      if (firstFlaggedNumeric) {
        setSelectedTestName(firstFlaggedNumeric.testName);
      }
    }
  }, [
    flaggedBiomarkers,
    focusedBiomarkerName,
    reportsFilter,
    setFocusedBiomarkerName,
    uniqueNumericTests,
  ]);

  const activeTestName =
    selectedTestName && uniqueNumericTests.includes(selectedTestName)
      ? selectedTestName
      : uniqueNumericTests[0] ?? "";

  const activeSeries = useMemo(() => {
    if (!activeTestName) return [];
    return [...biomarkers]
      .filter((b) => b.testName === activeTestName && b.numericValue !== null)
      .sort((a, b) => a.recordedDateIso.localeCompare(b.recordedDateIso));
  }, [activeTestName, biomarkers]);

  const activePoints = useMemo<TrendPoint[]>(
    () =>
      activeSeries.map((b) => ({
        label: ClinicalEvaluator.formatReadableDate(b.recordedDateIso).slice(0, 6),
        value: Number(b.numericValue),
        detailText: `${ClinicalEvaluator.formatReadableDate(b.recordedDateIso)} · ${b.valueText} ${b.unit} (${b.labFlag})`,
      })),
    [activeSeries]
  );

  const sampleRefItem = activeSeries[activeSeries.length - 1];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      processSelectedFile(file);
    }
  };

  return (
    <div className="space-y-6">
      <ScreenDisplayHeader
        kicker="AI-Assisted Report Vault"
        title="Medical Reports & Lab Trends"
        subtitle="Upload PDFs or lab photos for Gemini extraction, verify every biomarker manually, and compare trends across visits."
        actions={<GeminiConnectionBadge isOnline={isOnline} />}
      />

      {/* Hidden File Pickers */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Upload Charcoal Hero */}
      <CharcoalHeroCard className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SectionKicker dark>Human-in-the-Loop Verification</SectionKicker>
            <h2 className="mt-1 text-xl sm:text-2xl font-extrabold text-white">
              Upload a Lab Report or Medical Document
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#B7C6C2]">
              Nothing is saved automatically. You inspect and confirm every extracted biomarker before
              it enters your record.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <VitalisPrimaryButton
              icon={<Upload className="h-4 w-4" />}
              onClick={() => pdfInputRef.current?.click()}
              disabled={uploadState.status === "extracting"}
            >
              Upload PDF
            </VitalisPrimaryButton>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={uploadState.status === "extracting"}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#212B24] px-4 py-2 text-sm font-bold text-white hover:bg-[#2E3A32] disabled:opacity-50"
            >
              <ImagePlus className="h-4 w-4 text-[#B7C6C2]" />
              <span>Upload Photo</span>
            </button>
          </div>
        </div>

        {uploadState.status === "extracting" ? (
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#212B24] p-4">
            <Loader2 className="h-5 w-5 animate-spin text-[#CA0013]" />
            <div>
              <div className="text-sm font-bold text-white">
                Analyzing {uploadState.fileName} with Gemini AI…
              </div>
              <div className="text-xs text-[#B7C6C2]">
                Extracting biomarker values, lab reference ranges, and plain-language summaries.
              </div>
            </div>
          </div>
        ) : null}

        {uploadState.status === "error" ? (
          <div className="rounded-2xl border border-[#CA0013]/50 bg-[#FCE6E8] p-4 text-[#171E19] space-y-3">
            <div className="text-sm font-extrabold text-[#CA0013]">Report Extraction Issue</div>
            <p className="text-xs leading-relaxed text-[#171E19]">{uploadState.message}</p>
            <div className="flex flex-wrap gap-2">
              {uploadState.pendingFile ? (
                <>
                  <VitalisPrimaryButton
                    icon={<RefreshCw className="h-3.5 w-3.5" />}
                    onClick={() => retryFailedExtraction(uploadState.pendingFile!)}
                  >
                    Retry AI Extraction
                  </VitalisPrimaryButton>
                  <VitalisSecondaryButton
                    onClick={() => startManualVerificationFromFile(uploadState.pendingFile!)}
                  >
                    Enter Values Manually
                  </VitalisSecondaryButton>
                </>
              ) : null}
              <VitalisSecondaryButton onClick={discardPendingVerification}>
                Dismiss
              </VitalisSecondaryButton>
            </div>
          </div>
        ) : null}
      </CharcoalHeroCard>

      {/* Biomarker Trend Comparison */}
      {uniqueNumericTests.length > 0 ? (
        <SophisticatedCard className="space-y-4">
          <div>
            <SectionKicker>Multi-Report Comparison</SectionKicker>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#171E19]">
              Biomarker Trend Comparison
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {uniqueNumericTests.map((name) => (
              <SelectableChip
                key={name}
                label={name}
                selected={activeTestName === name}
                onClick={() => setSelectedTestName(name)}
              />
            ))}
          </div>

          <ClinicalTrendCanvas
            points={activePoints}
            unit={sampleRefItem?.unit ?? ""}
            primaryLabel={activeTestName}
            referenceMin={sampleRefItem?.refMin ?? null}
            referenceMax={sampleRefItem?.refMax ?? null}
          />
        </SophisticatedCard>
      ) : null}

      {/* Verified Report Library */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SectionKicker>
              {reportsFilter === "flagged"
                ? `Flagged Labs & Biomarkers (${flaggedBiomarkers.length} flagged across ${displayedReports.length} reports)`
                : `Verified Library (${reports.length})`}
            </SectionKicker>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#171E19]">
              {reportsFilter === "flagged" ? "Flagged Medical Reports & Biomarkers" : "Saved Medical Reports"}
            </h2>
          </div>

          <div className="flex w-fit rounded-full border border-[#B7C6C2]/50 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setReportsFilter("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                reportsFilter === "all" ? "bg-[#171E19] text-white" : "text-[#56645C] hover:text-[#171E19]"
              }`}
            >
              All Reports ({reports.length})
            </button>
            <button
              type="button"
              onClick={() => setReportsFilter("flagged")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                reportsFilter === "flagged" ? "bg-[#CA0013] text-white" : "text-[#56645C] hover:text-[#171E19]"
              }`}
            >
              Flagged Labs ({flaggedBiomarkers.length})
            </button>
          </div>
        </div>

        {reportsFilter === "flagged" ? (
          <SophisticatedCard className="space-y-3 border-[#CA0013]/30 bg-[#FCE6E8]/30">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-[#CA0013]" />
              <SectionKicker>Flagged Biomarker Breakdown</SectionKicker>
            </div>
            {flaggedBiomarkers.length === 0 ? (
              <p className="text-sm text-[#56645C]">
                No biomarkers are currently flagged outside normal laboratory ranges.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {flaggedBiomarkers.map((bm) => {
                  const parentReport = reports.find((r) => r.id === bm.reportId);
                  return (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => {
                        if (bm.numericValue !== null) {
                          setSelectedTestName(bm.testName);
                        }
                        if (parentReport) {
                          document
                            .getElementById(`report-card-${parentReport.id}`)
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                      }}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[#CA0013]/25 bg-white p-3.5 text-left transition-colors hover:border-[#CA0013]"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-extrabold text-[#171E19]">{bm.testName}</div>
                        <div className="text-sm font-extrabold text-[#CA0013] tabular-nums">
                          {bm.valueText} {bm.unit}{" "}
                          <span className="text-xs font-semibold text-[#56645C]">
                            (Ref: {bm.referenceRangeText || "Not stated"})
                          </span>
                        </div>
                        <div className="text-xs text-[#56645C] tabular-nums">
                          Report: {parentReport?.title || "Saved Lab"} ·{" "}
                          {ClinicalEvaluator.formatReadableDate(bm.recordedDateIso)}
                        </div>
                      </div>
                      <ClinicalStatusBadge
                        tone={ClinicalEvaluator.toneForLabFlag(bm.labFlag)}
                        label={bm.labFlag}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </SophisticatedCard>
        ) : null}

        {displayedReports.length === 0 ? (
          <EmptyStateCard
            icon={<FileText className="h-6 w-6" />}
            title={reportsFilter === "flagged" ? "No flagged lab reports" : "No verified reports yet"}
            description={
              reportsFilter === "flagged"
                ? "None of your verified medical reports contain biomarkers flagged outside reference ranges."
                : "Upload a blood test PDF or lab photo above. You will review every extracted number before saving."
            }
          />
        ) : (
          displayedReports.map((report) => {
            const reportBms = biomarkers.filter((b) => b.reportId === report.id);
            const mode = detailModeByReport[report.id] ?? "simple";

            return (
              <div key={report.id} id={`report-card-${report.id}`}>
                <SophisticatedCard className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#56645C] tabular-nums">
                      <span>{ClinicalEvaluator.formatReadableDate(report.reportDateIso)}</span>
                      <span>·</span>
                      <span>{report.labSource || "Laboratory"}</span>
                      {report.isDemo ? <span className="text-[#B46A00]">· Sample Demo</span> : null}
                    </div>
                    <h3 className="mt-1 text-xl font-extrabold text-[#171E19]">{report.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {report.fileDataUrl ? (
                      <VitalisSecondaryButton
                        icon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => openDocumentPreview(report)}
                      >
                        View Original
                      </VitalisSecondaryButton>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(report)}
                      aria-label={`Delete ${report.title}`}
                      className="rounded-full border border-[#B7C6C2] p-2 text-[#56645C] hover:border-[#CA0013] hover:bg-[#FCE6E8] hover:text-[#CA0013]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Simple vs Detailed Explanation Tabs */}
                <div className="flex items-center gap-1.5 rounded-full bg-[#EEEBE3] p-1 w-fit">
                  <button
                    type="button"
                    onClick={() =>
                      setDetailModeByReport((prev) => ({ ...prev, [report.id]: "simple" }))
                    }
                    className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                      mode === "simple" ? "bg-[#171E19] text-white" : "text-[#56645C]"
                    }`}
                  >
                    Simple Explanation
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDetailModeByReport((prev) => ({ ...prev, [report.id]: "detailed" }))
                    }
                    className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                      mode === "detailed" ? "bg-[#171E19] text-white" : "text-[#56645C]"
                    }`}
                  >
                    Detailed Context
                  </button>
                </div>

                <div className="rounded-2xl bg-[#EEEBE3]/65 p-4">
                  <FormattedHealthText
                    text={mode === "simple" ? report.summarySimple : report.summaryDetailed}
                  />
                </div>

                {report.unreadableNotes ? (
                  <div className="rounded-xl border border-[#B46A00]/30 bg-[#F8EEDB]/60 p-3 text-xs text-[#754400]">
                    <div className="font-extrabold">Notes / Unreadable Sections</div>
                    <p className="mt-1 whitespace-pre-line">{report.unreadableNotes}</p>
                  </div>
                ) : null}

                {reportBms.length > 0 ? (
                  <div className="space-y-2">
                    <SectionKicker>Verified Biomarkers ({reportBms.length})</SectionKicker>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {reportBms.map((bm) => {
                        const isFlagged = bm.labFlag !== "NORMAL";
                        return (
                          <div
                            key={bm.id}
                            className={`rounded-2xl border p-3.5 space-y-1.5 ${
                              isFlagged && reportsFilter === "flagged"
                                ? "border-[#CA0013]/45 bg-[#FCE6E8]/35"
                                : "border-[#B7C6C2]/35 bg-white"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-sm font-extrabold text-[#171E19]">
                                  {bm.testName}
                                </div>
                                <div className="text-base font-extrabold text-[#171E19] tabular-nums">
                                  {bm.valueText}{" "}
                                  <span className="text-xs font-semibold text-[#56645C]">
                                    {bm.unit}
                                  </span>
                                </div>
                              </div>
                              <ClinicalStatusBadge
                                tone={ClinicalEvaluator.toneForLabFlag(bm.labFlag)}
                                label={bm.labFlag}
                              />
                            </div>
                            <div className="text-xs font-semibold text-[#56645C] tabular-nums">
                              Lab Ref: {bm.referenceRangeText || "Not stated"}
                            </div>
                            <p className="text-xs leading-relaxed text-[#56645C]">
                              {mode === "simple" ? bm.simpleExplanation : bm.detailedExplanation}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
                </SophisticatedCard>
              </div>
            );
          })
        )}
      </div>

      <MedicalSafetyFooter isDemo={Boolean(profile?.isDemoProfile)} />

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete Medical Report?"
        description="Deleting this report also removes its extracted biomarkers from your local library and charts."
        onConfirm={() => {
          if (deleteTarget) deleteReport(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
