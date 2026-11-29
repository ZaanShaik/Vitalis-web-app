import type {
  ChatbotModelMode,
  ChatbotRole,
  ExtractedBiomarkerDraft,
  LabBiomarker,
  LabFlag,
  Medication,
  NearbyCarePlace,
  NearbyCareSearchResult,
  PendingReportFile,
  PlannerDayItem,
  ReportExtractionDraft,
  UserProfile,
  VitalMeasurement,
  WellnessPlan,
} from "../types/vitalis";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";
import { MarkdownSanitizer } from "../utils/markdownSanitizer";

export const CHATBOT_ROLE_META: Record<
  ChatbotRole,
  { displayName: string; shortDescription: string }
> = {
  HEALTH_GUIDE: {
    displayName: "Health Guide",
    shortDescription: "Balanced explanation of vitals, labs & everyday habits",
  },
  LAB_EXPLAINER: {
    displayName: "Lab Explainer",
    shortDescription: "Plain-language breakdown of test values & lab ranges",
  },
  FITNESS_DIET_COACH: {
    displayName: "Fitness & Diet Coach",
    shortDescription: "Safe, schedule-aware exercise & meal guidance",
  },
  DOCTOR_PREP: {
    displayName: "Doctor Visit Prep",
    shortDescription: "Organize questions & priorities for your clinician",
  },
};

export const CHATBOT_MODEL_META: Record<ChatbotModelMode, { label: string }> = {
  FAST_LITE: { label: "Fast · Flash Lite" },
  STANDARD_FLASH: { label: "Standard · Gemini 4" },
};

async function parseApiJson(res: Response, fallbackError: string): Promise<Record<string, unknown>> {
  const rawText = await res.text();
  let parsed: Record<string, unknown> | null = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }
  if (!res.ok) {
    if (parsed && typeof parsed.error === "string" && parsed.error.trim()) {
      throw new Error(parsed.error);
    }
    if (res.status === 404) {
      throw new Error(
        "The backend AI API endpoint (/api/ai/*) was not found on this deployment. Ensure server API routes are deployed and GEMINI_API_KEY is configured."
      );
    }
    throw new Error(rawText.trim().slice(0, 180) || fallbackError);
  }
  if (!parsed) {
    throw new Error(fallbackError);
  }
  return parsed;
}

export const VitalisAiClient = {
  async extractMedicalReport(
    file: PendingReportFile,
    profile: UserProfile | null
  ): Promise<ReportExtractionDraft> {
    const ageContext = profile?.ageYears
      ? `User age: ${profile.ageYears} years (${ClinicalEvaluator.resolveAgeGroup(profile.ageYears).label}).`
      : "User age: not provided.";
    const sexContext = profile?.sexAtBirth?.trim()
      ? `Sex: ${profile.sexAtBirth}.`
      : "Sex: not provided.";
    const regionContext = profile?.countryRegion?.trim()
      ? `Region: ${profile.countryRegion}.`
      : "Region: not provided.";

    const res = await fetch("/api/ai/extract-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payloads: [{ data: file.base64Data, mimeType: file.mimeType }],
        ageContext,
        sexContext,
        regionContext,
      }),
    });

    const data = await parseApiJson(res, "Failed to analyse report with Gemini AI.");

    const unreadableArr = Array.isArray(data.unreadableOrMissingNotes)
      ? (data.unreadableOrMissingNotes as string[])
          .map((s) => MarkdownSanitizer.sanitizeToReadableText(String(s)))
          .filter(Boolean)
      : [];
    const unreadableNotes =
      unreadableArr.length > 0 ? `• ${unreadableArr.join("\n• ")}` : "";

    const rawBiomarkers = Array.isArray(data.biomarkers) ? data.biomarkers : [];
    const biomarkers: ExtractedBiomarkerDraft[] = rawBiomarkers.map(
      (obj: Record<string, unknown>, idx: number) => {
        const numericVal =
          typeof obj.numericValue === "number" && !Number.isNaN(obj.numericValue)
            ? obj.numericValue
            : null;
        const refMin =
          typeof obj.refMin === "number" && !Number.isNaN(obj.refMin)
            ? obj.refMin
            : null;
        const refMax =
          typeof obj.refMax === "number" && !Number.isNaN(obj.refMax)
            ? obj.refMax
            : null;
        const rawFlag = String(obj.labFlag || "UNKNOWN").toUpperCase();
        const labFlag: LabFlag =
          rawFlag === "NORMAL" ||
          rawFlag === "HIGH" ||
          rawFlag === "LOW" ||
          rawFlag === "ABNORMAL"
            ? rawFlag
            : "UNKNOWN";

        return {
          localId: `bm_${Date.now()}_${idx}`,
          testName: String(obj.testName || "Unnamed test"),
          valueText: String(obj.valueText || "UNREADABLE"),
          numericValue: numericVal,
          unit: String(obj.unit || ""),
          referenceRangeText: String(obj.referenceRangeText || "Not stated on report"),
          refMin,
          refMax,
          labFlag,
          simpleExplanation: MarkdownSanitizer.sanitizeToReadableText(
            String(obj.simpleExplanation || "")
          ),
          detailedExplanation: MarkdownSanitizer.sanitizeToReadableText(
            String(obj.detailedExplanation || "")
          ),
          isUncertain:
            typeof obj.isUncertain === "boolean"
              ? obj.isUncertain
              : numericVal === null,
          uncertaintyNote: MarkdownSanitizer.sanitizeToReadableText(
            String(obj.uncertaintyNote || "")
          ),
        };
      }
    );

    const urgentRaw = data.urgentNotice
      ? MarkdownSanitizer.sanitizeToReadableText(String(data.urgentNotice))
      : "";
    const dateRaw = String(data.reportDateIso || "").trim();
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw)
      ? dateRaw
      : ClinicalEvaluator.todayIso();

    return {
      reportTitle:
        MarkdownSanitizer.sanitizeToReadableText(String(data.reportTitle || "")) ||
        "Uploaded Medical Report",
      reportDateIso: safeDate,
      labSource:
        MarkdownSanitizer.sanitizeToReadableText(String(data.labSource || "")) ||
        "Laboratory Report",
      summarySimple: MarkdownSanitizer.sanitizeToReadableText(
        String(data.summarySimple || "")
      ),
      summaryDetailed: MarkdownSanitizer.sanitizeToReadableText(
        String(data.summaryDetailed || "")
      ),
      unreadableNotes,
      urgentNotice: urgentRaw && urgentRaw.toLowerCase() !== "null" ? urgentRaw : null,
      biomarkers,
    };
  },

  async streamGroundedAssistantReply(params: {
    question: string;
    role: ChatbotRole;
    modelMode: ChatbotModelMode;
    profile: UserProfile | null;
    vitals: VitalMeasurement[];
    biomarkers: LabBiomarker[];
    medications: Medication[];
    historyPairs: Array<{ role: string; content: string }>;
    onChunk: (chunkText: string) => void;
  }): Promise<void> {
    const verifiedContext = ClinicalEvaluator.buildVerifiedContextBlock({
      profile: params.profile,
      vitals: params.vitals,
      biomarkers: params.biomarkers,
      medications: params.medications,
    });

    const response = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: params.question,
        role: params.role,
        modelMode: params.modelMode,
        verifiedContext,
        historyPairs: params.historyPairs,
      }),
    });

    if (!response.ok || !response.body) {
      throw new Error("Unable to reach Gemini AI assistant.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const evt of events) {
        const line = evt.split("\n").find((l) => l.startsWith("data: "));
        if (!line) continue;
        const jsonStr = line.slice(6).trim();
        if (!jsonStr) continue;
        const parsed = JSON.parse(jsonStr) as {
          chunk?: string;
          error?: string;
          done?: boolean;
        };
        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.chunk) {
          params.onChunk(parsed.chunk);
        }
      }
    }
  },

  async generateWorkoutPlan(params: {
    profile: UserProfile | null;
    vitals: VitalMeasurement[];
    goalFocus: string;
    equipment: string;
    daysPerWeek: number;
    durationMinutes: number;
    customNotes: string;
  }): Promise<WellnessPlan> {
    const contextBlock = ClinicalEvaluator.buildVerifiedContextBlock({
      profile: params.profile,
      vitals: params.vitals,
      biomarkers: [],
      medications: [],
    });

    const res = await fetch("/api/ai/workout-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contextBlock,
        goalFocus: params.goalFocus,
        equipment: params.equipment,
        daysPerWeek: params.daysPerWeek,
        durationMinutes: params.durationMinutes,
        customNotes: params.customNotes,
      }),
    });
    const data = await parseApiJson(res, "Failed to generate workout plan.");

    return {
      planType: "WORKOUT",
      title:
        MarkdownSanitizer.sanitizeToReadableText(String(data.title || "")) ||
        `${params.goalFocus} Workout Plan`,
      overview: MarkdownSanitizer.sanitizeToReadableText(String(data.overview || "")),
      safetyGuidance: MarkdownSanitizer.sanitizeToReadableText(
        String(data.safetyGuidance || "")
      ),
      scheduleJson: JSON.stringify(Array.isArray(data.days) ? data.days : []),
      preferencesSummary: `${params.goalFocus} · ${params.equipment} · ${params.daysPerWeek} days/wk · ${params.durationMinutes} min`,
      extraTip: MarkdownSanitizer.sanitizeToReadableText(String(data.extraTip || "")),
      updatedAt: Date.now(),
    };
  },

  async generateDietPlan(params: {
    profile: UserProfile | null;
    vitals: VitalMeasurement[];
    biomarkers: LabBiomarker[];
    goalFocus: string;
    mealsPerDay: string;
    prepStyle: string;
    exclusionsNotes: string;
  }): Promise<WellnessPlan> {
    const contextBlock = ClinicalEvaluator.buildVerifiedContextBlock({
      profile: params.profile,
      vitals: params.vitals,
      biomarkers: params.biomarkers,
      medications: [],
    });

    const res = await fetch("/api/ai/diet-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contextBlock,
        goalFocus: params.goalFocus,
        mealsPerDay: params.mealsPerDay,
        prepStyle: params.prepStyle,
        exclusionsNotes: params.exclusionsNotes,
      }),
    });
    const data = await parseApiJson(res, "Failed to generate diet plan.");

    return {
      planType: "DIET",
      title:
        MarkdownSanitizer.sanitizeToReadableText(String(data.title || "")) ||
        `${params.goalFocus} Meal Plan`,
      overview: MarkdownSanitizer.sanitizeToReadableText(String(data.overview || "")),
      safetyGuidance: MarkdownSanitizer.sanitizeToReadableText(
        String(data.safetyGuidance || "")
      ),
      scheduleJson: JSON.stringify(Array.isArray(data.days) ? data.days : []),
      preferencesSummary: `${params.goalFocus} · ${params.mealsPerDay} · ${params.prepStyle}`,
      extraTip: MarkdownSanitizer.sanitizeToReadableText(String(data.extraTip || "")),
      updatedAt: Date.now(),
    };
  },

  parsePlannerDays(scheduleJson: string): PlannerDayItem[] {
    try {
      const arr = JSON.parse(scheduleJson);
      if (!Array.isArray(arr)) return [];
      return arr.map((obj: Record<string, unknown>, idx: number) => ({
        dayLabel:
          MarkdownSanitizer.sanitizeToReadableText(String(obj.dayLabel || "")) ||
          `Day ${idx + 1}`,
        title: MarkdownSanitizer.sanitizeToReadableText(String(obj.focusTitle || "")),
        details: Array.isArray(obj.items)
          ? obj.items
              .map((item) => MarkdownSanitizer.sanitizeToReadableText(String(item)))
              .filter(Boolean)
          : [],
        note: MarkdownSanitizer.sanitizeToReadableText(String(obj.note || "")),
      }));
    } catch {
      return [];
    }
  },

  async searchNearbyCare(params: {
    facilityType: string;
    query: string;
    locationText: string;
    lat: number | null;
    lng: number | null;
    regionHint?: string;
  }): Promise<NearbyCareSearchResult> {
    const res = await fetch("/api/ai/nearby-care", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });

    const data = await parseApiJson(res, "Failed to search nearby medical facilities.");

    const rawPlaces = Array.isArray(data.places) ? data.places : [];
    const places: NearbyCarePlace[] = rawPlaces.map((p: Record<string, unknown>) => ({
      placeId: String(p.placeId || ""),
      title: MarkdownSanitizer.sanitizeToReadableText(String(p.title || "Medical Facility")),
      uri: String(p.uri || ""),
      text: MarkdownSanitizer.sanitizeToReadableText(String(p.text || "")),
      reviewSnippets: Array.isArray(p.reviewSnippets)
        ? (p.reviewSnippets as Array<Record<string, unknown>>).map((r) => ({
            title: r.title ? MarkdownSanitizer.sanitizeToReadableText(String(r.title)) : undefined,
            googleMapsUri: r.googleMapsUri ? String(r.googleMapsUri) : undefined,
            relativePublishTimeDescription: r.relativePublishTimeDescription
              ? String(r.relativePublishTimeDescription)
              : undefined,
            authorName: r.authorName ? String(r.authorName) : undefined,
          }))
        : [],
    }));

    return {
      summaryText: MarkdownSanitizer.sanitizeToReadableText(String(data.summaryText || "")),
      places,
      searchScopeLabel: String(data.searchScopeLabel || ""),
    };
  },

  async sendVoiceTurn(params: {
    audioBase64?: string;
    mimeType?: string;
    textInput?: string;
    role: ChatbotRole;
    voiceName: string;
    profile: UserProfile | null;
    vitals: VitalMeasurement[];
    biomarkers: LabBiomarker[];
    medications: Medication[];
    historyPairs?: Array<{ role: string; content: string }>;
  }): Promise<{
    userTranscript: string;
    replyText: string;
    audioBase64: string;
    audioMimeType: string;
  }> {
    const verifiedContext = ClinicalEvaluator.buildVerifiedContextBlock({
      profile: params.profile,
      vitals: params.vitals,
      biomarkers: params.biomarkers,
      medications: params.medications,
    });

    const res = await fetch("/api/ai/voice-turn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audioBase64: params.audioBase64,
        mimeType: params.mimeType,
        textInput: params.textInput,
        role: params.role,
        voiceName: params.voiceName,
        verifiedContext,
        historyPairs: params.historyPairs ?? [],
      }),
    });

    const data = await parseApiJson(res, "Failed to process voice conversation turn.");
    return {
      userTranscript: MarkdownSanitizer.sanitizeToReadableText(String(data.userTranscript || "")),
      replyText: MarkdownSanitizer.sanitizeToReadableText(String(data.replyText || "")),
      audioBase64: String(data.audioBase64 || ""),
      audioMimeType: String(data.audioMimeType || "audio/wav"),
    };
  },
};
