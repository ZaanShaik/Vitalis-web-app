import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  Download,
  FileText,
  RotateCcw,
  Share2,
  Trash2,
} from "lucide-react";
import {
  LifestyleDropdownSection,
  SleepTimingSection,
  WorkScheduleGmbDropdown,
} from "../components/HealthPickersAndSchedules";
import {
  CharcoalHeroCard,
  ConfirmDeleteDialog,
  MedicalSafetyFooter,
  ScreenDisplayHeader,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "../components/VitalisUi";
import { useVitalis } from "../store/VitalisContext";
import type { UserProfile } from "../types/vitalis";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";
import { PdfExporter } from "../utils/pdfExporter";

export const ConsultationBriefScreen: React.FC = () => {
  const { state, setRoute, buildConsultationBrief, showStatusBanner } = useVitalis();
  const [concern, setConcern] = useState("Routine follow-up & review of recent labs");
  const [visitGoal, setVisitGoal] = useState(
    "Confirm blood pressure & cholesterol targets and check if follow-up tests are needed"
  );

  const briefText = useMemo(
    () => buildConsultationBrief(concern, visitGoal),
    [buildConsultationBrief, concern, visitGoal]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(briefText);
      showStatusBanner("Consultation brief copied to clipboard.");
    } catch {
      showStatusBanner("Unable to copy automatically — select the preview text manually.");
    }
  };

  const handleExportPdf = async (share: boolean) => {
    const outcome = await PdfExporter.exportPlainTextPdf({
      fileName: `vitalis-doctor-brief-${ClinicalEvaluator.todayIso()}.pdf`,
      headerTitle: "Personal Health Consultation Brief",
      subtitle: `Prepared ${ClinicalEvaluator.formatReadableDate(ClinicalEvaluator.todayIso())}`,
      bodyText: briefText,
      share,
    });
    showStatusBanner(outcome === "shared" ? "Doctor brief PDF shared." : "Doctor brief PDF downloaded.");
  };

  const handleExportDoc = () => {
    PdfExporter.exportWordCompatibleDoc(
      `vitalis-doctor-brief-${ClinicalEvaluator.todayIso()}.doc`,
      "Personal Health Consultation Brief",
      briefText
    );
    showStatusBanner("Doctor brief saved as Word-compatible .doc file.");
  };

  return (
    <div className="space-y-6">
      <ScreenDisplayHeader
        kicker="Clinician Visit Preparation"
        title="Doctor Consultation Brief"
        subtitle="Compiles your context, vitals, verified biomarkers, active meds, and reminders into a clean 1-page clinician handout."
        actions={
          <VitalisSecondaryButton
            icon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => setRoute("home")}
          >
            Dashboard
          </VitalisSecondaryButton>
        }
      />

      <SophisticatedCard className="space-y-4">
        <SectionKicker>Appointment Focus</SectionKicker>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-bold text-[#56645C]">Main Concern for Visit</span>
            <input
              type="text"
              value={concern}
              onChange={(e) => setConcern(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm font-semibold text-[#171E19]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-[#56645C]">Goal for Appointment</span>
            <input
              type="text"
              value={visitGoal}
              onChange={(e) => setVisitGoal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm font-semibold text-[#171E19]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <VitalisPrimaryButton
            icon={<Download className="h-4 w-4" />}
            onClick={() => handleExportPdf(false)}
          >
            Export PDF
          </VitalisPrimaryButton>
          <VitalisSecondaryButton icon={<FileText className="h-4 w-4" />} onClick={handleExportDoc}>
            Save .doc
          </VitalisSecondaryButton>
          <VitalisSecondaryButton icon={<Copy className="h-4 w-4" />} onClick={handleCopy}>
            Copy Text
          </VitalisSecondaryButton>
          <VitalisSecondaryButton
            icon={<Share2 className="h-4 w-4" />}
            onClick={() => handleExportPdf(true)}
          >
            Share PDF
          </VitalisSecondaryButton>
        </div>
      </SophisticatedCard>

      <SophisticatedCard className="space-y-3">
        <SectionKicker>Live Brief Preview</SectionKicker>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-2xl border border-[#B7C6C2]/35 bg-[#EEEBE3]/65 p-4 text-xs leading-relaxed text-[#171E19] font-sans">
          {briefText}
        </pre>
      </SophisticatedCard>

      <MedicalSafetyFooter isDemo={Boolean(state.profile?.isDemoProfile)} />
    </div>
  );
};

const SEX_OPTIONS = ["Male", "Female", "Other / Prefer not to say"];
const DIET_OPTIONS = ["Non-vegetarian", "Vegetarian", "Vegan", "Pescatarian", "Low-Carb", "Mediterranean"];

function normalizeDietPreference(val: string | undefined): string {
  if (!val || val === "Balanced / Omnivore" || val === "Omnivore" || val === "Omnivorous") {
    return "Non-vegetarian";
  }
  return val;
}

export const ProfileAndDataScreen: React.FC = () => {
  const {
    state,
    setRoute,
    saveProfile,
    reopenOnboarding,
    loadSampleDemoData,
    wipeAllData,
    exportAllAsJson,
    exportRecordsPdf,
    showStatusBanner,
  } = useVitalis();

  const p = state.profile;

  const [displayName, setDisplayName] = useState(p?.displayName ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(p?.dateOfBirth ?? "");
  const [ageYearsInput, setAgeYearsInput] = useState(p?.ageYears != null ? String(p.ageYears) : "");
  const [sexAtBirth, setSexAtBirth] = useState(p?.sexAtBirth ?? "");
  const [countryRegion, setCountryRegion] = useState(p?.countryRegion ?? "");
  const [heightCmInput, setHeightCmInput] = useState(p?.heightCm != null ? String(p.heightCm) : "");
  const [existingConditions, setExistingConditions] = useState(p?.existingConditions ?? "");
  const [allergies, setAllergies] = useState(p?.allergiesAndIntolerances ?? "");
  const [injuries, setInjuries] = useState(p?.injuriesAndLimitations ?? "");
  const [historyNotes, setHistoryNotes] = useState(p?.medicalHistoryNotes ?? "");
  const [dietaryPreference, setDietaryPreference] = useState(
    normalizeDietPreference(p?.dietaryPreference)
  );
  const [fitnessGoals, setFitnessGoals] = useState(p?.fitnessGoals ?? "");
  const [exerciseSchedule, setExerciseSchedule] = useState(p?.exerciseSchedule ?? "");
  const [workSchedule, setWorkSchedule] = useState(p?.workSchedule ?? "");
  const [sleepBedtime, setSleepBedtime] = useState(p?.sleepBedtime || "23:00");
  const [sleepWakeTime, setSleepWakeTime] = useState(p?.sleepWakeTime || "07:00");
  const [smokingStatus, setSmokingStatus] = useState(p?.smokingStatus ?? "");
  const [alcoholStatus, setAlcoholStatus] = useState(p?.alcoholStatus ?? "");
  const [lifestyleHabits, setLifestyleHabits] = useState(p?.lifestyleHabits ?? "");

  const [wipeConfirmOpen, setWipeConfirmOpen] = useState(false);

  useEffect(() => {
    if (!p) return;
    setDisplayName(p.displayName);
    setDateOfBirth(p.dateOfBirth);
    setAgeYearsInput(p.ageYears != null ? String(p.ageYears) : "");
    setSexAtBirth(p.sexAtBirth);
    setCountryRegion(p.countryRegion);
    setHeightCmInput(p.heightCm != null ? String(p.heightCm) : "");
    setExistingConditions(p.existingConditions);
    setAllergies(p.allergiesAndIntolerances);
    setInjuries(p.injuriesAndLimitations);
    setHistoryNotes(p.medicalHistoryNotes);
    setDietaryPreference(normalizeDietPreference(p.dietaryPreference));
    setFitnessGoals(p.fitnessGoals);
    setExerciseSchedule(p.exerciseSchedule);
    setWorkSchedule(p.workSchedule);
    setSleepBedtime(p.sleepBedtime || "23:00");
    setSleepWakeTime(p.sleepWakeTime || "07:00");
    setSmokingStatus(p.smokingStatus);
    setAlcoholStatus(p.alcoholStatus);
    setLifestyleHabits(p.lifestyleHabits);
  }, [p]);

  const handleDobChange = (dob: string) => {
    setDateOfBirth(dob);
    const computed = ClinicalEvaluator.computeAgeFromDob(dob);
    if (computed !== null) {
      setAgeYearsInput(String(computed));
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAge = Number(ageYearsInput);
    const parsedHeight = Number(heightCmInput);
    const ageYears = !Number.isNaN(parsedAge) && parsedAge > 0 && parsedAge <= 125 ? parsedAge : null;
    const heightCm = !Number.isNaN(parsedHeight) && parsedHeight >= 60 && parsedHeight <= 250 ? parsedHeight : null;
    const sleepSummary = ClinicalEvaluator.buildSleepLifestyleSummary(
      sleepBedtime,
      sleepWakeTime,
      smokingStatus,
      alcoholStatus,
      lifestyleHabits
    );

    const nextProfile: UserProfile = {
      id: 1,
      displayName: displayName.trim(),
      dateOfBirth,
      ageYears,
      sexAtBirth,
      countryRegion: countryRegion.trim(),
      heightCm,
      existingConditions: existingConditions.trim(),
      allergiesAndIntolerances: allergies.trim(),
      injuriesAndLimitations: injuries.trim(),
      medicalHistoryNotes: historyNotes.trim(),
      dietaryPreference,
      fitnessGoals: fitnessGoals.trim(),
      sleepAndLifestyle: sleepSummary,
      sleepBedtime,
      sleepWakeTime,
      smokingStatus,
      alcoholStatus,
      lifestyleHabits,
      workSchedule,
      exerciseSchedule: exerciseSchedule.trim(),
      onboardingCompleted: true,
      isDemoProfile: false,
      updatedAt: Date.now(),
    };

    saveProfile(nextProfile, true, null);
  };

  return (
    <div className="space-y-6">
      <ScreenDisplayHeader
        kicker="Personal Vault & Exports"
        title="Profile & Data Management"
        subtitle="Update your clinical context, export full PDF or JSON backups, reload the sample demo, or wipe all local records."
        actions={
          <VitalisSecondaryButton
            icon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => setRoute("home")}
          >
            Dashboard
          </VitalisSecondaryButton>
        }
      />

      <CharcoalHeroCard className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <SectionKicker dark>Data Ownership & Portability</SectionKicker>
          <div className="mt-1 text-lg font-extrabold text-white">
            Export, Back Up or Reset Your Local Health Vault
          </div>
          <p className="mt-1 text-xs text-[#B7C6C2]">
            All data lives locally in your browser&apos;s IndexedDB storage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <VitalisPrimaryButton
            icon={<Download className="h-4 w-4" />}
            onClick={() => exportRecordsPdf(false)}
          >
            Export PDF
          </VitalisPrimaryButton>
          <button
            type="button"
            onClick={() => exportRecordsPdf(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#212B24] px-4 py-2 text-xs font-bold text-white hover:bg-[#2E3A32]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              PdfExporter.exportJsonBackup(exportAllAsJson());
              showStatusBanner("JSON backup downloaded.");
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#212B24] px-4 py-2 text-xs font-bold text-white hover:bg-[#2E3A32]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>JSON Backup</span>
          </button>
        </div>
      </CharcoalHeroCard>

      <SophisticatedCard>
        <form onSubmit={handleSaveProfile} className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <SectionKicker>Personal & Clinical Context</SectionKicker>
              <h2 className="text-lg font-extrabold text-[#171E19]">Health Profile</h2>
            </div>
            <VitalisSecondaryButton
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={reopenOnboarding}
            >
              Reopen Onboarding
            </VitalisSecondaryButton>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Display Name</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm font-bold text-[#171E19]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Country / Region</span>
              <input
                type="text"
                value={countryRegion}
                onChange={(e) => setCountryRegion(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Date of Birth</span>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => handleDobChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Age (yrs)</span>
                <input
                  type="number"
                  value={ageYearsInput}
                  onChange={(e) => setAgeYearsInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Height (cm)</span>
                <input
                  type="number"
                  value={heightCmInput}
                  onChange={(e) => setHeightCmInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
                />
              </label>
            </div>
          </div>

          <div>
            <span className="text-xs font-bold text-[#56645C]">Sex at Birth</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {SEX_OPTIONS.map((opt) => (
                <SelectableChip
                  key={opt}
                  label={opt}
                  selected={sexAtBirth === opt}
                  onClick={() => setSexAtBirth(opt)}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Existing Conditions</span>
              <input
                type="text"
                value={existingConditions}
                onChange={(e) => setExistingConditions(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Allergies & Intolerances</span>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Injuries & Limitations</span>
              <input
                type="text"
                value={injuries}
                onChange={(e) => setInjuries(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Fitness Goals</span>
              <input
                type="text"
                value={fitnessGoals}
                onChange={(e) => setFitnessGoals(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
              />
            </label>
          </div>

          <div>
            <span className="text-xs font-bold text-[#56645C]">Dietary Preference</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {DIET_OPTIONS.map((opt) => (
                <SelectableChip
                  key={opt}
                  label={opt}
                  selected={dietaryPreference === opt}
                  onClick={() => setDietaryPreference(opt)}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Exercise Schedule</span>
              <input
                type="text"
                value={exerciseSchedule}
                onChange={(e) => setExerciseSchedule(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Medical History Notes</span>
              <input
                type="text"
                value={historyNotes}
                onChange={(e) => setHistoryNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
              />
            </label>
          </div>

          <WorkScheduleGmbDropdown value={workSchedule} onChange={setWorkSchedule} />
          <SleepTimingSection
            bedtime={sleepBedtime}
            wakeTime={sleepWakeTime}
            onBedtimeChange={setSleepBedtime}
            onWakeTimeChange={setSleepWakeTime}
          />
          <LifestyleDropdownSection
            smokingStatus={smokingStatus}
            alcoholStatus={alcoholStatus}
            lifestyleHabits={lifestyleHabits}
            onSmokingChange={setSmokingStatus}
            onAlcoholChange={setAlcoholStatus}
            onHabitsChange={setLifestyleHabits}
          />

          <div className="flex justify-end">
            <VitalisPrimaryButton type="submit" icon={<Check className="h-4 w-4" />}>
              Save Profile Changes
            </VitalisPrimaryButton>
          </div>
        </form>
      </SophisticatedCard>

      {/* Demo & Reset Controls */}
      <SophisticatedCard className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <SectionKicker>Sandbox & Reset</SectionKicker>
          <div className="mt-0.5 text-sm font-extrabold text-[#171E19]">
            Sample Demo Profile or Full Data Wipe
          </div>
          <p className="text-xs text-[#56645C]">
            Load fictional Alex Mercer data to test features, or erase all local browser records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <VitalisSecondaryButton
            icon={<Database className="h-3.5 w-3.5" />}
            onClick={loadSampleDemoData}
          >
            Load Sample Demo
          </VitalisSecondaryButton>
          <button
            type="button"
            onClick={() => setWipeConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#CA0013]/40 bg-[#FCE6E8] px-4 py-2 text-xs font-extrabold text-[#CA0013] hover:bg-[#CA0013] hover:text-white transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete All Records</span>
          </button>
        </div>
      </SophisticatedCard>

      <MedicalSafetyFooter isDemo={Boolean(state.profile?.isDemoProfile)} />

      <ConfirmDeleteDialog
        open={wipeConfirmOpen}
        title="Delete All Local Health Records?"
        description="This permanently erases your profile, vitals, verified reports, medications, reminders, wellness plans, and chat history stored in this browser."
        confirmLabel="Delete Everything"
        onConfirm={() => {
          setWipeConfirmOpen(false);
          wipeAllData();
        }}
        onCancel={() => setWipeConfirmOpen(false)}
      />
    </div>
  );
};
