import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type {
  AppRoute,
  ChatMessage,
  ChatbotModelMode,
  ChatbotRole,
  DoseStatus,
  EmergencyAssessment,
  ExtractedBiomarkerDraft,
  GlucoseContext,
  HealthReminder,
  LabBiomarker,
  MedicalReport,
  Medication,
  PendingReportFile,
  ReminderCategory,
  ReportExtractionDraft,
  UserProfile,
  VitalMeasurement,
} from "../types/vitalis";
import { VitalisAiClient } from "../services/aiClient";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";
import { buildSampleDemoData } from "../utils/demoDataSeeder";
import { EmergencySafetyGuard } from "../utils/emergencySafetyGuard";
import { MarkdownSanitizer } from "../utils/markdownSanitizer";
import { PdfExporter } from "../utils/pdfExporter";
import { EMPTY_STATE, loadPersistedState, savePersistedState, type VitalisPersistedState } from "./vitalisStorage";

export type ReportUploadState =
  | { status: "idle" }
  | { status: "extracting"; fileName: string }
  | {
      status: "verification";
      pendingFile: PendingReportFile;
      draft: ReportExtractionDraft;
      editableBiomarkers: ExtractedBiomarkerDraft[];
    }
  | { status: "error"; message: string; pendingFile: PendingReportFile | null };

export type AssistantStreamState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "streaming"; partialText: string }
  | { status: "error"; message: string };

export type PlannerUiState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string };

interface VitalisContextValue {
  hydrated: boolean;
  isOnline: boolean;
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  medicationsTab: "medications" | "reminders";
  setMedicationsTab: (tab: "medications" | "reminders") => void;
  reportsFilter: "all" | "flagged";
  setReportsFilter: (filter: "all" | "flagged") => void;
  focusedBiomarkerName: string | null;
  setFocusedBiomarkerName: (name: string | null) => void;
  openReportsPage: (options?: { focusFlagged?: boolean; biomarkerName?: string | null }) => void;
  openMedicationsPage: (tab?: "medications" | "reminders") => void;
  state: VitalisPersistedState;
  urgentVitalAlert: EmergencyAssessment | null;
  dismissUrgentVitalAlert: () => void;
  statusBanner: string | null;
  showStatusBanner: (msg: string) => void;
  clearStatusBanner: () => void;

  // Profile & Onboarding
  saveProfile: (profile: UserProfile, markOnboardingComplete?: boolean, initialWeightKg?: number | null) => void;
  skipOnboardingForNow: () => void;
  reopenOnboarding: () => void;
  loadSampleDemoData: () => void;
  wipeAllData: () => void;
  exportAllAsJson: () => string;

  // Vitals
  addVitalMeasurement: (params: {
    dateIso: string;
    timeText: string;
    systolicBp: number | null;
    diastolicBp: number | null;
    glucoseMmol: number | null;
    glucoseContext: GlucoseContext;
    weightKg: number | null;
    heightCmUpdate: number | null;
    note: string;
  }) => void;
  deleteVital: (id: number) => void;

  // Reports
  uploadState: ReportUploadState;
  previewReport: MedicalReport | null;
  processSelectedFile: (file: File) => Promise<void>;
  retryFailedExtraction: (pendingFile: PendingReportFile) => Promise<void>;
  startManualVerificationFromFile: (pendingFile: PendingReportFile) => void;
  updateDraftMetadata: (title: string, dateIso: string, labSource: string) => void;
  updateBiomarkerDraft: (updated: ExtractedBiomarkerDraft) => void;
  addBlankBiomarkerRow: () => void;
  removeBiomarkerRow: (localId: string) => void;
  confirmAndSaveVerifiedReport: () => void;
  discardPendingVerification: () => void;
  deleteReport: (id: number) => void;
  openDocumentPreview: (report: MedicalReport) => void;
  closeDocumentPreview: () => void;

  // Medications & Reminders
  addMedication: (params: {
    name: string;
    dosage: string;
    frequency: string;
    timingLabel: string;
    startDateIso: string;
    endDateIso: string;
    prescriber: string;
    purpose: string;
    notes: string;
    refillReminderDateIso: string;
  }) => void;
  toggleMedicationActive: (id: number) => void;
  deleteMedication: (id: number) => void;
  logMedicationDose: (medicationId: number, dateIso: string, status: DoseStatus) => void;
  addReminder: (params: {
    title: string;
    category: ReminderCategory;
    dueDateIso: string;
    timeText: string;
    notes: string;
    targetValueText: string;
    notifyAtDueTime: boolean;
  }) => void;
  toggleReminderCompleted: (id: number) => void;
  deleteReminder: (id: number) => void;

  // Assistant
  selectedRole: ChatbotRole;
  setSelectedRole: (role: ChatbotRole) => void;
  selectedModelMode: ChatbotModelMode;
  setSelectedModelMode: (mode: ChatbotModelMode) => void;
  streamState: AssistantStreamState;
  assistantEmergencyBanner: EmergencyAssessment | null;
  dismissAssistantEmergency: () => void;
  dismissAssistantError: () => void;
  sendAssistantQuestion: (rawInput: string) => Promise<void>;
  appendVoiceTranscriptPair: (userText: string, assistantText: string) => void;
  clearChatHistory: () => void;

  // Planners & Brief
  workoutUiState: PlannerUiState;
  dietUiState: PlannerUiState;
  generateWorkoutPlan: (params: {
    goalFocus: string;
    equipment: string;
    daysPerWeek: number;
    durationMinutes: number;
    customNotes: string;
  }) => Promise<void>;
  generateDietPlan: (params: {
    goalFocus: string;
    mealsPerDay: string;
    prepStyle: string;
    exclusionsNotes: string;
  }) => Promise<void>;
  dismissWorkoutError: () => void;
  dismissDietError: () => void;
  buildConsultationBrief: (concern: string, visitGoal: string) => string;
  exportRecordsPdf: (share?: boolean) => Promise<void>;
}

const VitalisContext = createContext<VitalisContextValue | null>(null);

function readFileAsPending(file: File): Promise<PendingReportFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIdx = dataUrl.indexOf(",");
      const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      resolve({
        fileName: file.name,
        mimeType: file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg"),
        sizeBytes: file.size,
        dataUrl,
        base64Data,
      });
    };
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });
}

export const VitalisProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<VitalisPersistedState>(EMPTY_STATE);
  const [route, setRoute] = useState<AppRoute>("home");
  const [medicationsTab, setMedicationsTab] = useState<"medications" | "reminders">("medications");
  const [reportsFilter, setReportsFilter] = useState<"all" | "flagged">("all");
  const [focusedBiomarkerName, setFocusedBiomarkerName] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const [urgentVitalAlert, setUrgentVitalAlert] = useState<EmergencyAssessment | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<ReportUploadState>({ status: "idle" });
  const [previewReport, setPreviewReport] = useState<MedicalReport | null>(null);

  const [selectedRole, setSelectedRole] = useState<ChatbotRole>("HEALTH_GUIDE");
  const [selectedModelMode, setSelectedModelMode] = useState<ChatbotModelMode>("STANDARD_FLASH");
  const [streamState, setStreamState] = useState<AssistantStreamState>({ status: "idle" });
  const [assistantEmergencyBanner, setAssistantEmergencyBanner] = useState<EmergencyAssessment | null>(null);

  const [workoutUiState, setWorkoutUiState] = useState<PlannerUiState>({ status: "idle" });
  const [dietUiState, setDietUiState] = useState<PlannerUiState>({ status: "idle" });

  const stateRef = useRef(state);
  stateRef.current = state;

  const notifiedIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    loadPersistedState().then((loaded) => {
      setState(loaded);
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    savePersistedState(state);
  }, [state, hydrated]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Poll due reminders every 30s for Web Notifications while app is open
  useEffect(() => {
    const checkDueReminders = () => {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      const nowIso = ClinicalEvaluator.todayIso();
      const nowHm = ClinicalEvaluator.currentTimeHm();
      for (const rem of stateRef.current.reminders) {
        if (
          rem.notifyAtDueTime &&
          !rem.isCompleted &&
          !notifiedIdsRef.current.has(rem.id) &&
          (rem.dueDateIso < nowIso || (rem.dueDateIso === nowIso && rem.timeText <= nowHm))
        ) {
          notifiedIdsRef.current.add(rem.id);
          new Notification(`Vitalis: ${rem.title}`, {
            body: rem.notes || `Scheduled health reminder (${rem.category})`,
            icon: "/vitalis-icon.png",
          });
        }
      }
    };
    const timer = window.setInterval(checkDueReminders, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const showStatusBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
  }, []);

  const clearStatusBanner = useCallback(() => setStatusBanner(null), []);

  const openReportsPage = useCallback(
    (options?: { focusFlagged?: boolean; biomarkerName?: string | null }) => {
      setReportsFilter(options?.focusFlagged ? "flagged" : "all");
      setFocusedBiomarkerName(options?.biomarkerName ?? null);
      setRoute("reports");
    },
    []
  );

  const openMedicationsPage = useCallback((tab: "medications" | "reminders" = "medications") => {
    setMedicationsTab(tab);
    setRoute("medications");
  }, []);

  const saveProfile = useCallback(
    (profile: UserProfile, markOnboardingComplete = true, initialWeightKg: number | null = null) => {
      const now = Date.now();
      setState((prev) => {
        const nextVitals = [...prev.vitals];
        if (initialWeightKg !== null && initialWeightKg > 0) {
          nextVitals.unshift({
            id: now + Math.floor(Math.random() * 1000),
            dateIso: ClinicalEvaluator.todayIso(),
            timeText: ClinicalEvaluator.currentTimeHm(),
            systolicBp: null,
            diastolicBp: null,
            glucoseMmol: null,
            glucoseContext: "fasting",
            weightKg: initialWeightKg,
            note: "Logged via profile setup",
            isDemo: false,
            createdAt: now,
          });
        }
        return {
          ...prev,
          profile: {
            ...profile,
            id: 1,
            onboardingCompleted: markOnboardingComplete,
            isDemoProfile: false,
            updatedAt: now,
          },
          vitals: nextVitals,
        };
      });
      setStatusBanner("Health profile saved.");
    },
    []
  );

  const skipOnboardingForNow = useCallback(() => {
    setState((prev) => ({ ...prev, onboardingSkipped: true }));
  }, []);

  const reopenOnboarding = useCallback(() => {
    setState((prev) => ({
      ...prev,
      onboardingSkipped: false,
      profile: prev.profile ? { ...prev.profile, onboardingCompleted: false } : null,
    }));
  }, []);

  const loadSampleDemoData = useCallback(() => {
    const demo = buildSampleDemoData();
    setState({
      ...EMPTY_STATE,
      profile: demo.profile,
      onboardingSkipped: false,
      vitals: demo.vitals,
      reports: demo.reports,
      biomarkers: demo.biomarkers,
      medications: demo.medications,
      doseLogs: demo.doseLogs,
      reminders: demo.reminders,
    });
    setUrgentVitalAlert(null);
    setRoute("home");
    setStatusBanner("Loaded clearly labelled Sample Demo Data.");
  }, []);

  const wipeAllData = useCallback(() => {
    setState(EMPTY_STATE);
    setUrgentVitalAlert(null);
    setAssistantEmergencyBanner(null);
    setRoute("home");
    setStatusBanner("All local health records cleared.");
  }, []);

  const addVitalMeasurement = useCallback(
    (params: {
      dateIso: string;
      timeText: string;
      systolicBp: number | null;
      diastolicBp: number | null;
      glucoseMmol: number | null;
      glucoseContext: GlucoseContext;
      weightKg: number | null;
      heightCmUpdate: number | null;
      note: string;
    }) => {
      const now = Date.now();
      const entry: VitalMeasurement = {
        id: now + Math.floor(Math.random() * 1000),
        dateIso: params.dateIso || ClinicalEvaluator.todayIso(),
        timeText: params.timeText || ClinicalEvaluator.currentTimeHm(),
        systolicBp: params.systolicBp,
        diastolicBp: params.diastolicBp,
        glucoseMmol: params.glucoseMmol,
        glucoseContext: params.glucoseContext,
        weightKg: params.weightKg,
        note: params.note.trim(),
        isDemo: false,
        createdAt: now,
      };

      setState((prev) => {
        const nextProfile =
          params.heightCmUpdate !== null
            ? {
                ...(prev.profile ?? {
                  id: 1,
                  displayName: "",
                  dateOfBirth: "",
                  ageYears: null,
                  sexAtBirth: "",
                  countryRegion: "",
                  heightCm: params.heightCmUpdate,
                  existingConditions: "",
                  allergiesAndIntolerances: "",
                  injuriesAndLimitations: "",
                  medicalHistoryNotes: "",
                  dietaryPreference: "",
                  fitnessGoals: "",
                  sleepAndLifestyle: "",
                  sleepBedtime: "",
                  sleepWakeTime: "",
                  smokingStatus: "",
                  alcoholStatus: "",
                  lifestyleHabits: "",
                  workSchedule: "",
                  exerciseSchedule: "",
                  onboardingCompleted: true,
                  isDemoProfile: false,
                  updatedAt: now,
                }),
                heightCm: params.heightCmUpdate,
                isDemoProfile: false,
                updatedAt: now,
              }
            : prev.profile;

        const nextVitals = [entry, ...prev.vitals].sort((a, b) =>
          b.dateIso !== a.dateIso ? b.dateIso.localeCompare(a.dateIso) : b.timeText.localeCompare(a.timeText)
        );
        return { ...prev, profile: nextProfile, vitals: nextVitals };
      });

      const region = stateRef.current.profile?.countryRegion ?? "";
      const emergency = EmergencySafetyGuard.evaluateVitalReading(entry, region);
      if (emergency) {
        setUrgentVitalAlert(emergency);
      } else {
        setStatusBanner("Measurement saved to your local log.");
      }
    },
    []
  );

  const deleteVital = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      vitals: prev.vitals.filter((v) => v.id !== id),
    }));
    setStatusBanner("Measurement removed.");
  }, []);

  const analyzePendingFile = useCallback(async (pendingFile: PendingReportFile) => {
    if (!navigator.onLine) {
      setUploadState({
        status: "error",
        message: "No active internet connection. Connect to the internet so Vitalis can analyze your report.",
        pendingFile,
      });
      return;
    }
    setUploadState({ status: "extracting", fileName: pendingFile.fileName });
    try {
      const draft = await VitalisAiClient.extractMedicalReport(pendingFile, stateRef.current.profile);
      setUploadState({
        status: "verification",
        pendingFile,
        draft,
        editableBiomarkers: draft.biomarkers,
      });
    } catch (err) {
      setUploadState({
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gemini extraction failed. You can retry or enter values manually.",
        pendingFile,
      });
    }
  }, []);

  const processSelectedFile = useCallback(
    async (file: File) => {
      setUploadState({ status: "extracting", fileName: file.name });
      try {
        const pendingFile = await readFileAsPending(file);
        await analyzePendingFile(pendingFile);
      } catch (err) {
        setUploadState({
          status: "error",
          message: err instanceof Error ? err.message : "Could not read selected file.",
          pendingFile: null,
        });
      }
    },
    [analyzePendingFile]
  );

  const retryFailedExtraction = useCallback(
    async (pendingFile: PendingReportFile) => {
      await analyzePendingFile(pendingFile);
    },
    [analyzePendingFile]
  );

  const startManualVerificationFromFile = useCallback((pendingFile: PendingReportFile) => {
    const emptyDraft: ReportExtractionDraft = {
      reportTitle: pendingFile.fileName,
      reportDateIso: ClinicalEvaluator.todayIso(),
      labSource: "",
      summarySimple: "Manual entry by user from original uploaded file.",
      summaryDetailed:
        "Verify all test names, values, units, and printed laboratory reference ranges directly from the document.",
      unreadableNotes: "AI extraction was skipped or unavailable; values entered manually.",
      urgentNotice: null,
      biomarkers: [],
    };
    setUploadState({
      status: "verification",
      pendingFile,
      draft: emptyDraft,
      editableBiomarkers: [
        {
          localId: `manual_${Date.now()}`,
          testName: "",
          valueText: "",
          numericValue: null,
          unit: "",
          referenceRangeText: "",
          refMin: null,
          refMax: null,
          labFlag: "UNKNOWN",
          simpleExplanation: "",
          detailedExplanation: "",
          isUncertain: false,
          uncertaintyNote: "",
        },
      ],
    });
  }, []);

  const updateDraftMetadata = useCallback((title: string, dateIso: string, labSource: string) => {
    setUploadState((prev) => {
      if (prev.status !== "verification") return prev;
      return {
        ...prev,
        draft: { ...prev.draft, reportTitle: title, reportDateIso: dateIso, labSource },
      };
    });
  }, []);

  const updateBiomarkerDraft = useCallback((updated: ExtractedBiomarkerDraft) => {
    setUploadState((prev) => {
      if (prev.status !== "verification") return prev;
      return {
        ...prev,
        editableBiomarkers: prev.editableBiomarkers.map((item) =>
          item.localId === updated.localId ? { ...updated, isUncertain: false } : item
        ),
      };
    });
  }, []);

  const addBlankBiomarkerRow = useCallback(() => {
    setUploadState((prev) => {
      if (prev.status !== "verification") return prev;
      const blank: ExtractedBiomarkerDraft = {
        localId: `manual_${Date.now()}`,
        testName: "",
        valueText: "",
        numericValue: null,
        unit: "",
        referenceRangeText: "Not stated on report",
        refMin: null,
        refMax: null,
        labFlag: "UNKNOWN",
        simpleExplanation: "User-entered laboratory value.",
        detailedExplanation: "Verified manually by user.",
        isUncertain: false,
        uncertaintyNote: "",
      };
      return { ...prev, editableBiomarkers: [...prev.editableBiomarkers, blank] };
    });
  }, []);

  const removeBiomarkerRow = useCallback((localId: string) => {
    setUploadState((prev) => {
      if (prev.status !== "verification") return prev;
      return {
        ...prev,
        editableBiomarkers: prev.editableBiomarkers.filter((item) => item.localId !== localId),
      };
    });
  }, []);

  const confirmAndSaveVerifiedReport = useCallback(() => {
    if (uploadState.status !== "verification") return;
    const { pendingFile, draft, editableBiomarkers } = uploadState;
    const cleanRows = editableBiomarkers.filter(
      (b) => b.testName.trim().length > 0 && b.valueText.trim().length > 0
    );
    const now = Date.now();
    const reportId = now + Math.floor(Math.random() * 1000);

    const newReport: MedicalReport = {
      id: reportId,
      title: draft.reportTitle.trim() || pendingFile.fileName,
      reportDateIso: draft.reportDateIso || ClinicalEvaluator.todayIso(),
      labSource: draft.labSource.trim(),
      fileName: pendingFile.fileName,
      mimeType: pendingFile.mimeType,
      fileSizeBytes: pendingFile.sizeBytes,
      fileDataUrl: pendingFile.dataUrl,
      summarySimple: draft.summarySimple,
      summaryDetailed: draft.summaryDetailed,
      unreadableNotes: draft.unreadableNotes,
      verifiedAt: now,
      isDemo: false,
    };

    const newBiomarkers: LabBiomarker[] = cleanRows.map((item, idx) => {
      const trimmedVal = item.valueText.trim();
      const parsedNum = Number(trimmedVal);
      return {
        id: now + idx + 1000,
        reportId,
        testName: item.testName.trim(),
        valueText: trimmedVal,
        numericValue: !Number.isNaN(parsedNum) && trimmedVal !== "" ? parsedNum : item.numericValue,
        unit: item.unit.trim(),
        referenceRangeText: item.referenceRangeText.trim(),
        refMin: item.refMin,
        refMax: item.refMax,
        labFlag: item.labFlag,
        simpleExplanation: item.simpleExplanation,
        detailedExplanation: item.detailedExplanation,
        uncertaintyNote: item.isUncertain ? item.uncertaintyNote : "",
        recordedDateIso: newReport.reportDateIso,
        verified: true,
      };
    });

    setState((prev) => ({
      ...prev,
      reports: [newReport, ...prev.reports].sort((a, b) => b.reportDateIso.localeCompare(a.reportDateIso)),
      biomarkers: [...newBiomarkers, ...prev.biomarkers].sort((a, b) =>
        b.recordedDateIso.localeCompare(a.recordedDateIso)
      ),
    }));
    setUploadState({ status: "idle" });
    setStatusBanner("Verified medical report saved to local library.");
  }, [uploadState]);

  const discardPendingVerification = useCallback(() => {
    setUploadState({ status: "idle" });
  }, []);

  const deleteReport = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      reports: prev.reports.filter((r) => r.id !== id),
      biomarkers: prev.biomarkers.filter((b) => b.reportId !== id),
    }));
    setStatusBanner("Report removed.");
  }, []);

  const openDocumentPreview = useCallback((report: MedicalReport) => {
    setPreviewReport(report);
  }, []);

  const closeDocumentPreview = useCallback(() => {
    setPreviewReport(null);
  }, []);

  const addMedication = useCallback(
    (params: {
      name: string;
      dosage: string;
      frequency: string;
      timingLabel: string;
      startDateIso: string;
      endDateIso: string;
      prescriber: string;
      purpose: string;
      notes: string;
      refillReminderDateIso: string;
    }) => {
      const now = Date.now();
      const med: Medication = {
        id: now + Math.floor(Math.random() * 1000),
        name: params.name.trim(),
        dosage: params.dosage.trim(),
        frequency: params.frequency.trim(),
        timingLabel: params.timingLabel.trim(),
        startDateIso: params.startDateIso || ClinicalEvaluator.todayIso(),
        endDateIso: params.endDateIso.trim(),
        prescriber: params.prescriber.trim(),
        purpose: params.purpose.trim(),
        notes: params.notes.trim(),
        refillReminderDateIso: params.refillReminderDateIso.trim(),
        isActive: true,
        isDemo: false,
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        medications: [med, ...prev.medications],
      }));
      setStatusBanner(`Added ${params.name} to your medication schedule.`);
    },
    []
  );

  const toggleMedicationActive = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      medications: prev.medications.map((m) => (m.id === id ? { ...m, isActive: !m.isActive } : m)),
    }));
  }, []);

  const deleteMedication = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      medications: prev.medications.filter((m) => m.id !== id),
      doseLogs: prev.doseLogs.filter((d) => d.medicationId !== id),
    }));
    setStatusBanner("Medication removed.");
  }, []);

  const logMedicationDose = useCallback((medicationId: number, dateIso: string, status: DoseStatus) => {
    setState((prev) => {
      const existing = prev.doseLogs.find(
        (d) => d.medicationId === medicationId && d.dateIso === dateIso
      );
      const filtered = prev.doseLogs.filter(
        (d) => !(d.medicationId === medicationId && d.dateIso === dateIso)
      );
      if (existing && existing.status === status) {
        return { ...prev, doseLogs: filtered };
      }
      return {
        ...prev,
        doseLogs: [
          {
            id: Date.now() + Math.floor(Math.random() * 1000),
            medicationId,
            dateIso,
            status,
            note: "",
            loggedAt: Date.now(),
          },
          ...filtered,
        ],
      };
    });
  }, []);

  const addReminder = useCallback(
    (params: {
      title: string;
      category: ReminderCategory;
      dueDateIso: string;
      timeText: string;
      notes: string;
      targetValueText: string;
      notifyAtDueTime: boolean;
    }) => {
      const now = Date.now();
      const rem: HealthReminder = {
        id: now + Math.floor(Math.random() * 1000),
        title: params.title.trim(),
        category: params.category,
        dueDateIso: params.dueDateIso || ClinicalEvaluator.todayIso(),
        timeText: params.timeText || "09:00",
        notes: params.notes.trim(),
        targetValueText: params.targetValueText.trim(),
        currentValueText: "",
        isCompleted: false,
        notifyAtDueTime: params.notifyAtDueTime,
        isDemo: false,
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        reminders: [...prev.reminders, rem].sort((a, b) => a.dueDateIso.localeCompare(b.dueDateIso)),
      }));
      setStatusBanner("Reminder saved.");
    },
    []
  );

  const toggleReminderCompleted = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, isCompleted: !r.isCompleted } : r)),
    }));
  }, []);

  const deleteReminder = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  }, []);

  const dismissAssistantEmergency = useCallback(() => setAssistantEmergencyBanner(null), []);
  const dismissAssistantError = useCallback(() => {
    setStreamState((prev) => (prev.status === "error" ? { status: "idle" } : prev));
  }, []);

  const sendAssistantQuestion = useCallback(
    async (rawInput: string) => {
      const question = rawInput.trim();
      if (!question || streamState.status === "loading" || streamState.status === "streaming") {
        return;
      }

      const currentSnap = stateRef.current;
      const region = currentSnap.profile?.countryRegion ?? "";
      const urgentCheck = EmergencySafetyGuard.evaluateUserText(question, region);

      const userMsgId = Date.now();
      setState((prev) => ({
        ...prev,
        chatMessages: [
          ...prev.chatMessages,
          {
            id: userMsgId,
            role: "USER",
            content: question,
            isUrgentFlagged: Boolean(urgentCheck),
            timestamp: userMsgId,
          },
        ],
      }));

      if (urgentCheck) {
        setAssistantEmergencyBanner(urgentCheck);
        const immediateLines = [
          "⚠️ Urgent Care Guidance",
          "",
          urgentCheck.guidance,
        ];
        if (urgentCheck.askLocationForEmergency) {
          immediateLines.push(
            "",
            "If you share your country or city, I can show the local emergency number—otherwise please contact emergency services immediately."
          );
        }
        const replyId = Date.now() + 1;
        setState((prev) => ({
          ...prev,
          chatMessages: [
            ...prev.chatMessages,
            {
              id: replyId,
              role: "ASSISTANT",
              content: immediateLines.join("\n"),
              isUrgentFlagged: true,
              timestamp: replyId,
            },
          ],
        }));
        setStreamState({ status: "idle" });
        return;
      }

      if (!navigator.onLine) {
        setStreamState({
          status: "error",
          message: "No active internet connection. Connect to Wi-Fi or data so Vitalis can access Gemini AI.",
        });
        return;
      }

      setStreamState({ status: "loading" });
      let accumulated = "";
      try {
        const historyPairs = currentSnap.chatMessages.map((m) => ({
          role: m.role,
          content: m.content,
        }));

        await VitalisAiClient.streamGroundedAssistantReply({
          question,
          role: selectedRole,
          modelMode: selectedModelMode,
          profile: currentSnap.profile,
          vitals: currentSnap.vitals,
          biomarkers: currentSnap.biomarkers,
          medications: currentSnap.medications,
          historyPairs,
          onChunk: (chunk) => {
            accumulated += chunk;
            const cleanStream = MarkdownSanitizer.sanitizeStreamForRichDisplay(accumulated);
            setStreamState({ status: "streaming", partialText: cleanStream });
          },
        });

        const finalReply = MarkdownSanitizer.sanitizeToReadableText(accumulated);
        if (finalReply) {
          const replyId = Date.now() + 2;
          setState((prev) => ({
            ...prev,
            chatMessages: [
              ...prev.chatMessages,
              {
                id: replyId,
                role: "ASSISTANT",
                content: finalReply,
                isUrgentFlagged: false,
                timestamp: replyId,
              },
            ],
          }));
          setStreamState({ status: "idle" });
        } else {
          setStreamState({
            status: "error",
            message: "The AI chatbot returned an empty response. Please try again.",
          });
        }
      } catch (err) {
        setStreamState({
          status: "error",
          message: MarkdownSanitizer.sanitizeToReadableText(
            err instanceof Error ? err.message : "Failed to generate assistant response."
          ),
        });
      }
    },
    [selectedModelMode, selectedRole, streamState.status]
  );

  const appendVoiceTranscriptPair = useCallback((userText: string, assistantText: string) => {
    const cleanUser = MarkdownSanitizer.sanitizeToReadableText(userText).trim();
    const cleanAssistant = MarkdownSanitizer.sanitizeToReadableText(assistantText).trim();
    if (!cleanUser && !cleanAssistant) return;

    const currentSnap = stateRef.current;
    const emergency = cleanUser
      ? EmergencySafetyGuard.evaluateUserText(cleanUser, currentSnap.profile?.countryRegion ?? "")
      : null;
    if (emergency) {
      setAssistantEmergencyBanner(emergency);
    }

    const baseId = Date.now();
    setState((prev) => {
      const additions: ChatMessage[] = [];
      if (cleanUser) {
        additions.push({
          id: baseId,
          role: "USER",
          content: cleanUser,
          isUrgentFlagged: Boolean(emergency),
          timestamp: baseId,
        });
      }
      if (cleanAssistant) {
        additions.push({
          id: baseId + 1,
          role: "ASSISTANT",
          content: cleanAssistant,
          isUrgentFlagged: Boolean(emergency),
          timestamp: baseId + 1,
        });
      }
      return {
        ...prev,
        chatMessages: [...prev.chatMessages, ...additions],
      };
    });
  }, []);

  const clearChatHistory = useCallback(() => {
    setState((prev) => ({ ...prev, chatMessages: [] }));
    setAssistantEmergencyBanner(null);
    setStreamState({ status: "idle" });
  }, []);

  const generateWorkoutPlan = useCallback(
    async (params: {
      goalFocus: string;
      equipment: string;
      daysPerWeek: number;
      durationMinutes: number;
      customNotes: string;
    }) => {
      if (!navigator.onLine) {
        setWorkoutUiState({
          status: "error",
          message: "No active internet connection. Connect to generate your AI Workout Plan.",
        });
        return;
      }
      setWorkoutUiState({ status: "loading" });
      try {
        const plan = await VitalisAiClient.generateWorkoutPlan({
          profile: stateRef.current.profile,
          vitals: stateRef.current.vitals,
          ...params,
        });
        setState((prev) => ({ ...prev, workoutPlan: plan }));
        setWorkoutUiState({ status: "idle" });
      } catch (err) {
        setWorkoutUiState({
          status: "error",
          message: err instanceof Error ? err.message : "Could not generate workout plan.",
        });
      }
    },
    []
  );

  const generateDietPlan = useCallback(
    async (params: {
      goalFocus: string;
      mealsPerDay: string;
      prepStyle: string;
      exclusionsNotes: string;
    }) => {
      if (!navigator.onLine) {
        setDietUiState({
          status: "error",
          message: "No active internet connection. Connect to generate your AI Diet Plan.",
        });
        return;
      }
      setDietUiState({ status: "loading" });
      try {
        const plan = await VitalisAiClient.generateDietPlan({
          profile: stateRef.current.profile,
          vitals: stateRef.current.vitals,
          biomarkers: stateRef.current.biomarkers,
          ...params,
        });
        setState((prev) => ({ ...prev, dietPlan: plan }));
        setDietUiState({ status: "idle" });
      } catch (err) {
        setDietUiState({
          status: "error",
          message: err instanceof Error ? err.message : "Could not generate diet plan.",
        });
      }
    },
    []
  );

  const dismissWorkoutError = useCallback(() => setWorkoutUiState({ status: "idle" }), []);
  const dismissDietError = useCallback(() => setDietUiState({ status: "idle" }), []);

  const buildConsultationBrief = useCallback((concern: string, visitGoal: string) => {
    const s = stateRef.current;
    return ClinicalEvaluator.buildConsultationBriefText({
      profile: s.profile,
      vitals: s.vitals,
      biomarkers: s.biomarkers,
      medications: s.medications,
      reminders: s.reminders,
      concern,
      visitGoal,
    });
  }, []);

  const exportRecordsPdf = useCallback(async (share = false) => {
    const s = stateRef.current;
    const outcome = await PdfExporter.exportHealthRecordsPdf({
      profile: s.profile,
      vitals: s.vitals,
      reports: s.reports,
      biomarkers: s.biomarkers,
      medications: s.medications,
      reminders: s.reminders,
      share,
    });
    setStatusBanner(
      outcome === "shared" ? "Health records PDF shared." : "Health records exported as PDF."
    );
  }, []);

  const exportAllAsJson = useCallback(() => {
    const s = stateRef.current;
    return JSON.stringify(
      {
        exportedAt: ClinicalEvaluator.todayIso(),
        isDemoData: s.profile?.isDemoProfile ?? false,
        profile: s.profile,
        vitals: s.vitals,
        verifiedReports: s.reports.map((r) => ({
          title: r.title,
          date: r.reportDateIso,
          labSource: r.labSource,
          summarySimple: r.summarySimple,
        })),
        verifiedBiomarkers: s.biomarkers,
        medications: s.medications,
        remindersAndGoals: s.reminders,
      },
      null,
      2
    );
  }, []);

  return (
    <VitalisContext.Provider
      value={{
        hydrated,
        isOnline,
        route,
        setRoute,
        medicationsTab,
        setMedicationsTab,
        reportsFilter,
        setReportsFilter,
        focusedBiomarkerName,
        setFocusedBiomarkerName,
        openReportsPage,
        openMedicationsPage,
        state,
        urgentVitalAlert,
        dismissUrgentVitalAlert: () => setUrgentVitalAlert(null),
        statusBanner,
        showStatusBanner,
        clearStatusBanner,
        saveProfile,
        skipOnboardingForNow,
        reopenOnboarding,
        loadSampleDemoData,
        wipeAllData,
        exportAllAsJson,
        addVitalMeasurement,
        deleteVital,
        uploadState,
        previewReport,
        processSelectedFile,
        retryFailedExtraction,
        startManualVerificationFromFile,
        updateDraftMetadata,
        updateBiomarkerDraft,
        addBlankBiomarkerRow,
        removeBiomarkerRow,
        confirmAndSaveVerifiedReport,
        discardPendingVerification,
        deleteReport,
        openDocumentPreview,
        closeDocumentPreview,
        addMedication,
        toggleMedicationActive,
        deleteMedication,
        logMedicationDose,
        addReminder,
        toggleReminderCompleted,
        deleteReminder,
        selectedRole,
        setSelectedRole,
        selectedModelMode,
        setSelectedModelMode,
        streamState,
        assistantEmergencyBanner,
        dismissAssistantEmergency,
        dismissAssistantError,
        sendAssistantQuestion,
        appendVoiceTranscriptPair,
        clearChatHistory,
        workoutUiState,
        dietUiState,
        generateWorkoutPlan,
        generateDietPlan,
        dismissWorkoutError,
        dismissDietError,
        buildConsultationBrief,
        exportRecordsPdf,
      }}
    >
      {children}
    </VitalisContext.Provider>
  );
};

export function useVitalis(): VitalisContextValue {
  const ctx = useContext(VitalisContext);
  if (!ctx) throw new Error("useVitalis must be used inside VitalisProvider");
  return ctx;
}
