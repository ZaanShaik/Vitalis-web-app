import React from "react";
import { ArrowLeft, Download } from "lucide-react";
import {
  SectionKicker,
  SophisticatedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "../components/VitalisUi";
import { useVitalis } from "../store/VitalisContext";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";

export const OriginalDocumentViewerScreen: React.FC = () => {
  const { previewReport, closeDocumentPreview } = useVitalis();
  if (!previewReport) return null;

  const isImage = previewReport.mimeType.startsWith("image/");
  const isPdf = previewReport.mimeType === "application/pdf" || previewReport.fileName.toLowerCase().endsWith(".pdf");

  const handleDownloadOriginal = () => {
    const a = document.createElement("a");
    a.href = previewReport.fileDataUrl;
    a.download = previewReport.fileName || "medical-report";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-screen vitalis-ambient-backdrop px-4 py-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <VitalisSecondaryButton
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={closeDocumentPreview}
            >
              Back
            </VitalisSecondaryButton>
            <div>
              <SectionKicker>
                Original Uploaded Document · {ClinicalEvaluator.formatReadableDate(previewReport.reportDateIso)}
              </SectionKicker>
              <h1 className="text-xl font-extrabold text-[#171E19]">{previewReport.title}</h1>
            </div>
          </div>

          <VitalisPrimaryButton icon={<Download className="h-4 w-4" />} onClick={handleDownloadOriginal}>
            Download Original
          </VitalisPrimaryButton>
        </div>

        <SophisticatedCard className="overflow-hidden p-2 sm:p-4">
          {isImage ? (
            <div className="flex justify-center bg-[#171E19]/5 rounded-2xl p-3">
              <img
                src={previewReport.fileDataUrl}
                alt={previewReport.title}
                className="max-h-[78vh] w-auto rounded-xl object-contain"
              />
            </div>
          ) : isPdf ? (
            <iframe
              src={previewReport.fileDataUrl}
              title={previewReport.title}
              className="h-[78vh] w-full rounded-2xl border border-[#B7C6C2]/40 bg-white"
            />
          ) : (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm font-bold text-[#171E19]">
                Inline preview is unavailable for {previewReport.mimeType || "this file type"}.
              </p>
              <VitalisPrimaryButton icon={<Download className="h-4 w-4" />} onClick={handleDownloadOriginal}>
                Download File ({previewReport.fileName})
              </VitalisPrimaryButton>
            </div>
          )}
        </SophisticatedCard>
      </div>
    </div>
  );
};
