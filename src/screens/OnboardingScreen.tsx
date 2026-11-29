import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Database, ShieldCheck, Sparkles } from "lucide-react";
import { LifestyleDropdownSection, SleepTimingSection, WorkScheduleGmbDropdown } from "../components/HealthPickersAndSchedules";
import {
  CharcoalHeroCard,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  SophisticatedNestedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "../components/VitalisUi";
import { useVitalis } from "../store/VitalisContext";
import type { UserProfile } from "../types/vitalis";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";

const SEX_OPTIONS = ["Male", "Female", "Other / Prefer not to say"];
const DIET_OPTIONS = ["Non-vegetarian", "Vegetarian", "Vegan", "Pescatarian", "Low-Carb", "Mediterranean"];

export const OnboardingScreen: React.FC = () => {
  const { state, saveProfile, skipOnboardingForNow, loadSampleDemoData } = useVitalis();
  const existing = state.profile;

  const [step, setStep] = useState<number>(1);
  const [displayName, setDisplayName] = useState(existing?.isDemoProfile ? "" : existing?.displayName ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(existing?.isDemoProfile ? "" : existing?.dateOfBirth ?? "");
  const [ageYearsInput, setAgeYearsInput] = useState(
    existing?.isDemoProfile || existing?.ageYears == null ? "" : String(existing.ageYears)
  );
  const [sexAtBirth, setSexAtBirth] = useState(existing?.isDemoProfile ? "" : existing?.sexAtBirth ?? "");
  const [countryRegion, setCountryRegion] = useState(existing?.isDemoProfile ? "" : existing?.countryRegion ?? "");
  const [heightCmInput, setHeightCmInput] = useState(
    existing?.isDemoProfile || existing?.heightCm == null ? "" : String(existing.heightCm)
  );
  const [initialWeightInput, setInitialWeightInput] = useState("");

  const [existingConditions, setExistingConditions] = useState(
    existing?.isDemoProfile ? "" : existing?.existingConditions ?? ""
  );
  const [allergiesAndIntolerances, setAllergiesAndIntolerances] = useState(
    existing?.isDemoProfile ? "" : existing?.allergiesAndIntolerances ?? ""
  );
  const [injuriesAndLimitations, setInjuriesAndLimitations] = useState(
    existing?.isDemoProfile ? "" : existing?.injuriesAndLimitations ?? ""
  );
  const [medicalHistoryNotes, setMedicalHistoryNotes] = useState(
    existing?.isDemoProfile ? "" : existing?.medicalHistoryNotes ?? ""
  );

  const [dietaryPreference, setDietaryPreference] = useState(
    existing?.isDemoProfile
      ? "Non-vegetarian"
      : existing?.dietaryPreference === "Balanced / Omnivore"
        ? "Non-vegetarian"
        : existing?.dietaryPreference || "Non-vegetarian"
  );
  const [fitnessGoals, setFitnessGoals] = useState(existing?.isDemoProfile ? "" : existing?.fitnessGoals ?? "");
  const [workSchedule, setWorkSchedule] = useState(existing?.isDemoProfile ? "" : existing?.workSchedule ?? "");
  const [sleepBedtime, setSleepBedtime] = useState(existing?.isDemoProfile ? "23:00" : existing?.sleepBedtime || "23:00");
  const [sleepWakeTime, setSleepWakeTime] = useState(existing?.isDemoProfile ? "07:00" : existing?.sleepWakeTime || "07:00");
  const [smokingStatus, setSmokingStatus] = useState(existing?.isDemoProfile ? "" : existing?.smokingStatus ?? "");
  const [alcoholStatus, setAlcoholStatus] = useState(existing?.isDemoProfile ? "" : existing?.alcoholStatus ?? "");
  const [lifestyleHabits, setLifestyleHabits] = useState(existing?.isDemoProfile ? "" : existing?.lifestyleHabits ?? "");
  const [exerciseSchedule, setExerciseSchedule] = useState(existing?.isDemoProfile ? "" : existing?.exerciseSchedule ?? "");

  const handleDobChange = (dob: string) => {
    setDateOfBirth(dob);
    const computed = ClinicalEvaluator.computeAgeFromDob(dob);
    if (computed !== null) {
      setAgeYearsInput(String(computed));
    }
  };

  const handleFinish = () => {
    const parsedAge = Number(ageYearsInput);
    const parsedHeight = Number(heightCmInput);
    const parsedWeight = Number(initialWeightInput);
    const ageYears = !Number.isNaN(parsedAge) && parsedAge > 0 && parsedAge <= 125 ? parsedAge : null;
    const heightCm = !Number.isNaN(parsedHeight) && parsedHeight >= 60 && parsedHeight <= 250 ? parsedHeight : null;
    const weightKg = !Number.isNaN(parsedWeight) && parsedWeight >= 20 && parsedWeight <= 350 ? parsedWeight : null;

    const sleepSummary = ClinicalEvaluator.buildSleepLifestyleSummary(
      sleepBedtime,
      sleepWakeTime,
      smokingStatus,
      alcoholStatus,
      lifestyleHabits
    );

    const profile: UserProfile = {
      id: 1,
      displayName: displayName.trim(),
      dateOfBirth,
      ageYears,
      sexAtBirth: sexAtBirth.trim(),
      countryRegion: countryRegion.trim(),
      heightCm,
      existingConditions: existingConditions.trim(),
      allergiesAndIntolerances: allergiesAndIntolerances.trim(),
      injuriesAndLimitations: injuriesAndLimitations.trim(),
      medicalHistoryNotes: medicalHistoryNotes.trim(),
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

    saveProfile(profile, true, weightKg);
  };

  return (
    <div className="min-h-screen vitalis-ambient-backdrop px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/vitalis-icon.png"
              alt="Vitalis"
              className="h-10 w-10 rounded-xl border border-[#B7C6C2]/50 bg-white object-cover"
            />
            <div>
              <SectionKicker>Personal Health Vault Setup</SectionKicker>
              <div className="text-lg font-extrabold text-[#171E19]">
                Vitalis · Step {step} of 4
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={skipOnboardingForNow}
            className="rounded-full border border-[#B7C6C2] bg-white px-4 py-1.5 text-xs font-bold text-[#56645C] hover:text-[#171E19]"
          >
            Skip for now
          </button>
        </div>

        {/* Progress indicator */}
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`h-2 rounded-full transition-colors ${
                s <= step ? "bg-[#CA0013]" : "bg-[#B7C6C2]/45"
              }`}
            />
          ))}
        </div>

        {step === 1 ? (
          <CharcoalHeroCard className="space-y-4">
            <div className="flex items-center gap-2 text-[#B7C6C2]">
              <ShieldCheck className="h-5 w-5 text-[#CA0013]" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Local-First & Clinician-Ready
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Your complete health record, kept private in your browser.
            </h1>
            <p className="text-sm leading-relaxed text-[#B7C6C2]">
              Vitalis stores vitals, verified lab reports, medications, and wellness plans locally on
              this device. Gemini AI is only contacted when you upload a lab report, send a chat
              question, or generate a workout or meal plan.
            </p>
            <div className="rounded-2xl border border-white/15 bg-[#212B24] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-extrabold text-white">
                  Want to explore with sample data first?
                </div>
                <div className="text-xs text-[#B7C6C2]">
                  Loads fictional profile "Alex Mercer (Sample)" with 14-day vitals, blood tests, and meds.
                </div>
              </div>
              <button
                type="button"
                onClick={loadSampleDemoData}
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#171E19] hover:bg-[#EEEBE3]"
              >
                <Database className="h-3.5 w-3.5 text-[#CA0013]" />
                <span>Load Sample Demo</span>
              </button>
            </div>
          </CharcoalHeroCard>
        ) : null}

        {step === 2 ? (
          <SophisticatedCard className="space-y-4">
            <div>
              <SectionKicker>Step 2 · Demographics & Baseline</SectionKicker>
              <h2 className="mt-1 text-xl font-extrabold text-[#171E19]">
                About You & Body Measurements
              </h2>
              <p className="mt-1 text-xs text-[#56645C]">
                Age group calibrates adult vs. teen vs. senior blood pressure, BMI, and AI guidance.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-bold text-[#56645C]">Display Name</span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., Jordan Patel"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#171E19]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Date of Birth</span>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => handleDobChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm font-bold text-[#171E19] tabular-nums"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Age (years)</span>
                <input
                  type="number"
                  value={ageYearsInput}
                  onChange={(e) => setAgeYearsInput(e.target.value)}
                  placeholder="Auto-filled from DOB"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm font-bold text-[#171E19] tabular-nums"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Country / Region</span>
                <input
                  type="text"
                  value={countryRegion}
                  onChange={(e) => setCountryRegion(e.target.value)}
                  placeholder="e.g., United Kingdom, US, India"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm text-[#171E19]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-xs font-bold text-[#56645C]">Height (cm)</span>
                  <input
                    type="number"
                    value={heightCmInput}
                    onChange={(e) => setHeightCmInput(e.target.value)}
                    placeholder="175"
                    className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2.5 text-sm font-bold text-[#171E19] tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-[#56645C]">Weight (kg)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={initialWeightInput}
                    onChange={(e) => setInitialWeightInput(e.target.value)}
                    placeholder="72.0"
                    className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2.5 text-sm font-bold text-[#171E19] tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold text-[#56645C]">Sex at Birth (for lab ref ranges)</div>
              <div className="flex flex-wrap gap-2">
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
          </SophisticatedCard>
        ) : null}

        {step === 3 ? (
          <SophisticatedCard className="space-y-4">
            <div>
              <SectionKicker>Step 3 · Clinical Safety Context</SectionKicker>
              <h2 className="mt-1 text-xl font-extrabold text-[#171E19]">
                Conditions, Allergies & Injuries
              </h2>
              <p className="mt-1 text-xs text-[#56645C]">
                Helps AI workouts avoid joint strain, meal plans skip allergens, and briefs highlight risks.
              </p>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Existing Medical Conditions</span>
                <input
                  type="text"
                  value={existingConditions}
                  onChange={(e) => setExistingConditions(e.target.value)}
                  placeholder="e.g., Mild hypertension, Asthma, Type 2 diabetes (or None)"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm text-[#171E19]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Allergies & Food Intolerances</span>
                <input
                  type="text"
                  value={allergiesAndIntolerances}
                  onChange={(e) => setAllergiesAndIntolerances(e.target.value)}
                  placeholder="e.g., Penicillin, Shellfish, Lactose intolerance"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm text-[#171E19]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Injuries & Movement Limitations</span>
                <input
                  type="text"
                  value={injuriesAndLimitations}
                  onChange={(e) => setInjuriesAndLimitations(e.target.value)}
                  placeholder="e.g., Right knee discomfort on deep squats"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm text-[#171E19]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Additional Medical History Notes</span>
                <textarea
                  rows={2}
                  value={medicalHistoryNotes}
                  onChange={(e) => setMedicalHistoryNotes(e.target.value)}
                  placeholder="Past surgeries, family history, or clinician priorities..."
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm text-[#171E19]"
                />
              </label>
            </div>
          </SophisticatedCard>
        ) : null}

        {step === 4 ? (
          <SophisticatedCard className="space-y-4">
            <div>
              <SectionKicker>Step 4 · Routine, Sleep & Goals</SectionKicker>
              <h2 className="mt-1 text-xl font-extrabold text-[#171E19]">
                Daily Rhythm & Wellness Preferences
              </h2>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold text-[#56645C]">Dietary Preference</div>
              <div className="flex flex-wrap gap-2">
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
                <span className="text-xs font-bold text-[#56645C]">Fitness & Wellness Goals</span>
                <input
                  type="text"
                  value={fitnessGoals}
                  onChange={(e) => setFitnessGoals(e.target.value)}
                  placeholder="e.g., Lower BP, 30 min daily walk"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm text-[#171E19]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Current Exercise Schedule</span>
                <input
                  type="text"
                  value={exerciseSchedule}
                  onChange={(e) => setExerciseSchedule(e.target.value)}
                  placeholder="e.g., 3x/week morning walks"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2.5 text-sm text-[#171E19]"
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
          </SophisticatedCard>
        ) : null}

        <SophisticatedNestedCard className="flex items-center justify-between gap-3">
          {step > 1 ? (
            <VitalisSecondaryButton
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              Back
            </VitalisSecondaryButton>
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#56645C]">
              <Sparkles className="h-4 w-4 text-[#CA0013]" />
              <span>Editable anytime in Profile & Data</span>
            </div>
          )}

          {step < 4 ? (
            <VitalisPrimaryButton
              icon={<ArrowRight className="h-4 w-4" />}
              onClick={() => setStep((s) => Math.min(4, s + 1))}
            >
              Continue
            </VitalisPrimaryButton>
          ) : (
            <VitalisPrimaryButton icon={<Check className="h-4 w-4" />} onClick={handleFinish}>
              Complete Setup
            </VitalisPrimaryButton>
          )}
        </SophisticatedNestedCard>
      </div>
    </div>
  );
};
