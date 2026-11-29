export type ClinicalTone = "INFO" | "OK" | "WATCH" | "ALERT";

export type AgeGroupKey = "TEENAGER" | "ADULT" | "SENIOR" | "UNSPECIFIED";

export interface AgeGroupInfo {
  key: AgeGroupKey;
  label: string;
}

export interface ClinicalStatusResult {
  tone: ClinicalTone;
  label: string;
  detail: string;
}

export type GlucoseContext = "fasting" | "post_meal" | "random";

export type LabFlag = "NORMAL" | "HIGH" | "LOW" | "ABNORMAL" | "UNKNOWN";

export type DoseStatus = "TAKEN" | "MISSED" | "SKIPPED";

export type ReminderCategory = "CHECKUP" | "TEST" | "MEDICATION" | "EXERCISE" | "GOAL";

export interface UserProfile {
  id: number;
  displayName: string;
  dateOfBirth: string;
  ageYears: number | null;
  sexAtBirth: string;
  countryRegion: string;
  heightCm: number | null;
  existingConditions: string;
  allergiesAndIntolerances: string;
  injuriesAndLimitations: string;
  medicalHistoryNotes: string;
  dietaryPreference: string;
  fitnessGoals: string;
  sleepAndLifestyle: string;
  sleepBedtime: string;
  sleepWakeTime: string;
  smokingStatus: string;
  alcoholStatus: string;
  lifestyleHabits: string;
  workSchedule: string;
  exerciseSchedule: string;
  onboardingCompleted: boolean;
  isDemoProfile: boolean;
  updatedAt: number;
}

export interface VitalMeasurement {
  id: number;
  dateIso: string;
  timeText: string;
  systolicBp: number | null;
  diastolicBp: number | null;
  glucoseMmol: number | null;
  glucoseContext: GlucoseContext;
  weightKg: number | null;
  note: string;
  isDemo: boolean;
  createdAt: number;
}

export interface MedicalReport {
  id: number;
  title: string;
  reportDateIso: string;
  labSource: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  fileDataUrl: string;
  summarySimple: string;
  summaryDetailed: string;
  unreadableNotes: string;
  verifiedAt: number;
  isDemo: boolean;
}

export interface LabBiomarker {
  id: number;
  reportId: number;
  testName: string;
  valueText: string;
  numericValue: number | null;
  unit: string;
  referenceRangeText: string;
  refMin: number | null;
  refMax: number | null;
  labFlag: LabFlag;
  simpleExplanation: string;
  detailedExplanation: string;
  uncertaintyNote: string;
  recordedDateIso: string;
  verified: boolean;
}

export interface Medication {
  id: number;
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
  isActive: boolean;
  isDemo: boolean;
  createdAt: number;
}

export interface DoseLog {
  id: number;
  medicationId: number;
  dateIso: string;
  status: DoseStatus;
  note: string;
  loggedAt: number;
}

export interface HealthReminder {
  id: number;
  title: string;
  category: ReminderCategory;
  dueDateIso: string;
  timeText: string;
  notes: string;
  targetValueText: string;
  currentValueText: string;
  isCompleted: boolean;
  notifyAtDueTime: boolean;
  isDemo: boolean;
  createdAt: number;
}

export interface ChatMessage {
  id: number;
  role: "USER" | "ASSISTANT";
  content: string;
  isUrgentFlagged: boolean;
  timestamp: number;
}

export interface PlannerDayItem {
  dayLabel: string;
  title: string;
  details: string[];
  note: string;
}

export interface WellnessPlan {
  planType: "WORKOUT" | "DIET";
  title: string;
  overview: string;
  safetyGuidance: string;
  scheduleJson: string;
  preferencesSummary: string;
  extraTip: string;
  updatedAt: number;
}

export type ChatbotRole = "HEALTH_GUIDE" | "LAB_EXPLAINER" | "FITNESS_DIET_COACH" | "DOCTOR_PREP";

export type ChatbotModelMode = "FAST_LITE" | "STANDARD_FLASH";

export interface ExtractedBiomarkerDraft {
  localId: string;
  testName: string;
  valueText: string;
  numericValue: number | null;
  unit: string;
  referenceRangeText: string;
  refMin: number | null;
  refMax: number | null;
  labFlag: LabFlag;
  simpleExplanation: string;
  detailedExplanation: string;
  isUncertain: boolean;
  uncertaintyNote: string;
}

export interface ReportExtractionDraft {
  reportTitle: string;
  reportDateIso: string;
  labSource: string;
  summarySimple: string;
  summaryDetailed: string;
  unreadableNotes: string;
  urgentNotice: string | null;
  biomarkers: ExtractedBiomarkerDraft[];
}

export interface PendingReportFile {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  base64Data: string;
}

export interface EmergencyAssessment {
  isUrgent: boolean;
  title: string;
  guidance: string;
  askLocationForEmergency: boolean;
}

export interface NearbyCareReviewSnippet {
  title?: string;
  googleMapsUri?: string;
  relativePublishTimeDescription?: string;
  authorName?: string;
}

export interface NearbyCarePlace {
  placeId: string;
  title: string;
  uri: string;
  text: string;
  reviewSnippets: NearbyCareReviewSnippet[];
}

export interface NearbyCareSearchResult {
  summaryText: string;
  places: NearbyCarePlace[];
  searchScopeLabel: string;
}

export type TopRoute = "home" | "vitals" | "reports" | "medications" | "assistant";
export type SecondaryRoute =
  | "care_locator"
  | "workout_planner"
  | "diet_planner"
  | "consultation_brief"
  | "profile_data";
export type AppRoute = TopRoute | SecondaryRoute;
