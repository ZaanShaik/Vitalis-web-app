import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Download,
  Dumbbell,
  Loader2,
  Share2,
  ShieldCheck,
  Sparkles,
  Utensils,
} from "lucide-react";
import {
  CharcoalHeroCard,
  EmptyStateCard,
  GeminiConnectionBadge,
  MedicalSafetyFooter,
  ScreenDisplayHeader,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "../components/VitalisUi";
import { VitalisAiClient } from "../services/aiClient";
import { useVitalis } from "../store/VitalisContext";
import { PdfExporter } from "../utils/pdfExporter";

const WORKOUT_GOALS = [
  "Weight Loss",
  "Weight Gain",
  "Building Muscle",
  "Cardiometabolic Health",
  "Low-Impact Joint Strength",
  "Mobility & Core",
];
const EQUIPMENT_OPTIONS = ["Bodyweight / Minimal", "Home Dumbbells", "Full Gym", "Resistance Bands"];
const WORKOUT_DAYS = [3, 4, 5, 6];
const WORKOUT_DURATIONS = [20, 30, 45, 60, 90, 120];

export const WorkoutPlannerScreen: React.FC = () => {
  const {
    state,
    isOnline,
    setRoute,
    workoutUiState,
    generateWorkoutPlan,
    dismissWorkoutError,
    showStatusBanner,
  } = useVitalis();

  const { profile, workoutPlan } = state;
  const [goalFocus, setGoalFocus] = useState("Cardiometabolic Health");
  const [equipment, setEquipment] = useState("Bodyweight / Minimal");
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [customNotes, setCustomNotes] = useState("");

  const parsedDays = useMemo(
    () => (workoutPlan ? VitalisAiClient.parsePlannerDays(workoutPlan.scheduleJson) : []),
    [workoutPlan]
  );

  const handleExport = async (share: boolean) => {
    if (!workoutPlan) return;
    const outcome = await PdfExporter.exportWellnessPlanPdf(workoutPlan, parsedDays, share);
    showStatusBanner(outcome === "shared" ? "Workout plan PDF shared." : "Workout plan PDF downloaded.");
  };

  return (
    <div className="space-y-6">
      <ScreenDisplayHeader
        kicker="Profile & Safety Aware"
        title="AI Workout Planner"
        subtitle="Generates a weekly exercise routine calibrated to your age, injuries, work schedule, and recorded vitals."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <VitalisSecondaryButton
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setRoute("home")}
            >
              Dashboard
            </VitalisSecondaryButton>
            <GeminiConnectionBadge isOnline={isOnline} compact />
          </div>
        }
      />

      <CharcoalHeroCard className="space-y-3">
        <div className="flex items-center gap-2 text-[#B7C6C2]">
          <ShieldCheck className="h-4 w-4 text-[#CA0013]" />
          <span className="text-xs font-bold uppercase tracking-wider">Safety Context Applied</span>
        </div>
        <div className="text-sm font-bold text-white">
          {profile?.ageYears ? `${profile.ageYears} yrs` : "Age not set"} · Injuries:{" "}
          {profile?.injuriesAndLimitations || "None reported"} · Conditions:{" "}
          {profile?.existingConditions || "None reported"}
        </div>
        <p className="text-xs text-[#B7C6C2]">
          Schedule: {profile?.workSchedule || "Flexible"} · Current activity:{" "}
          {profile?.exerciseSchedule || "Not specified"}
        </p>
      </CharcoalHeroCard>

      <SophisticatedCard className="space-y-4">
        <div>
          <SectionKicker>Configure Routine</SectionKicker>
          <h2 className="text-lg font-extrabold text-[#171E19]">Workout Preferences</h2>
        </div>

        <div className="space-y-3">
          <div>
            <span className="text-xs font-bold text-[#56645C]">Primary Focus</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {WORKOUT_GOALS.map((g) => (
                <SelectableChip
                  key={g}
                  label={g}
                  selected={goalFocus === g}
                  onClick={() => setGoalFocus(g)}
                />
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs font-bold text-[#56645C]">Available Equipment</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {EQUIPMENT_OPTIONS.map((eq) => (
                <SelectableChip
                  key={eq}
                  label={eq}
                  selected={equipment === eq}
                  onClick={() => setEquipment(eq)}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="text-xs font-bold text-[#56645C]">Days per Week</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {WORKOUT_DAYS.map((d) => (
                  <SelectableChip
                    key={d}
                    label={`${d} days`}
                    selected={daysPerWeek === d}
                    onClick={() => setDaysPerWeek(d)}
                  />
                ))}
              </div>
            </div>
            <div>
              <span className="text-xs font-bold text-[#56645C]">Session Duration</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {WORKOUT_DURATIONS.map((m) => (
                  <SelectableChip
                    key={m}
                    label={`${m} min`}
                    selected={durationMinutes === m}
                    onClick={() => setDurationMinutes(m)}
                  />
                ))}
              </div>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-[#56645C]">Additional Notes</span>
            <input
              type="text"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="e.g., Prefer morning outdoor walks or low-impact cycling"
              className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
            />
          </label>
        </div>

        {workoutUiState.status === "error" ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#CA0013]/35 bg-[#FCE6E8] px-3.5 py-2.5 text-xs text-[#8C000E]">
            <span className="font-bold">{workoutUiState.message}</span>
            <button type="button" onClick={dismissWorkoutError} className="font-extrabold underline">
              Dismiss
            </button>
          </div>
        ) : null}

        <div className="flex justify-end">
          <VitalisPrimaryButton
            disabled={workoutUiState.status === "loading"}
            icon={
              workoutUiState.status === "loading" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )
            }
            onClick={() =>
              generateWorkoutPlan({
                goalFocus,
                equipment,
                daysPerWeek,
                durationMinutes,
                customNotes,
              })
            }
          >
            {workoutUiState.status === "loading" ? "Generating Plan…" : "Generate Workout Plan"}
          </VitalisPrimaryButton>
        </div>
      </SophisticatedCard>

      {workoutPlan ? (
        <SophisticatedCard className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <SectionKicker>Saved Plan · {workoutPlan.preferencesSummary}</SectionKicker>
              <h2 className="mt-1 text-xl font-extrabold text-[#171E19]">{workoutPlan.title}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <VitalisSecondaryButton
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={() => handleExport(false)}
              >
                Export PDF
              </VitalisSecondaryButton>
              <VitalisSecondaryButton
                icon={<Share2 className="h-3.5 w-3.5" />}
                onClick={() => handleExport(true)}
              >
                Share
              </VitalisSecondaryButton>
            </div>
          </div>

          <p className="text-sm text-[#171E19] leading-relaxed">{workoutPlan.overview}</p>

          {workoutPlan.safetyGuidance ? (
            <div className="rounded-2xl border border-[#B46A00]/30 bg-[#F8EEDB] p-3.5 text-xs text-[#754400]">
              <span className="font-extrabold">Safety Note:</span> {workoutPlan.safetyGuidance}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {parsedDays.map((day, idx) => (
              <div
                key={`${day.dayLabel}_${idx}`}
                className="rounded-2xl border border-[#B7C6C2]/40 bg-white p-4 space-y-2"
              >
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#CA0013]">
                  {day.dayLabel}
                </div>
                <div className="text-base font-extrabold text-[#171E19]">{day.title}</div>
                <ul className="space-y-1 text-xs text-[#171E19]">
                  {day.details.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#266F4B]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                {day.note ? <p className="text-xs text-[#56645C] pt-1">{day.note}</p> : null}
              </div>
            ))}
          </div>

          {workoutPlan.extraTip ? (
            <div className="rounded-2xl bg-[#E4EFE9] p-3.5 text-xs text-[#174B31]">
              <span className="font-extrabold">Recovery Tip:</span> {workoutPlan.extraTip}
            </div>
          ) : null}
        </SophisticatedCard>
      ) : (
        <EmptyStateCard
          icon={<Dumbbell className="h-6 w-6" />}
          title="No workout plan saved yet"
          description="Select your preferences above and click Generate Workout Plan to build a tailored weekly routine."
        />
      )}

      <MedicalSafetyFooter isDemo={Boolean(profile?.isDemoProfile)} />
    </div>
  );
};

const DIET_GOALS = [
  "Weight Loss",
  "Weight Gain",
  "Weight Management",
  "Heart & Lipid Support",
  "Balanced Blood Sugar",
  "Sustained Energy",
];
const MEALS_PER_DAY = ["3 Balanced Meals", "3 Meals + 1 Snack", "2 Meals + 2 Snacks"];
const PREP_STYLES = ["Quick 15-min Prep", "Batch Meal Prep", "Home Cooked Traditional"];

export const DietPlannerScreen: React.FC = () => {
  const {
    state,
    isOnline,
    setRoute,
    dietUiState,
    generateDietPlan,
    dismissDietError,
    showStatusBanner,
  } = useVitalis();

  const { profile, dietPlan } = state;
  const [goalFocus, setGoalFocus] = useState("Heart & Lipid Support");
  const [mealsPerDay, setMealsPerDay] = useState("3 Balanced Meals");
  const [prepStyle, setPrepStyle] = useState("Quick 15-min Prep");
  const [exclusionsNotes, setExclusionsNotes] = useState("");

  const parsedDays = useMemo(
    () => (dietPlan ? VitalisAiClient.parsePlannerDays(dietPlan.scheduleJson) : []),
    [dietPlan]
  );

  const handleExport = async (share: boolean) => {
    if (!dietPlan) return;
    const outcome = await PdfExporter.exportWellnessPlanPdf(dietPlan, parsedDays, share);
    showStatusBanner(outcome === "shared" ? "Diet plan PDF shared." : "Diet plan PDF downloaded.");
  };

  return (
    <div className="space-y-6">
      <ScreenDisplayHeader
        kicker="Allergy & Lab Aware"
        title="AI Diet Planner"
        subtitle="Generates practical 7-day meal ideas tailored to your dietary preferences, food allergies, and verified labs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <VitalisSecondaryButton
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setRoute("home")}
            >
              Dashboard
            </VitalisSecondaryButton>
            <GeminiConnectionBadge isOnline={isOnline} compact />
          </div>
        }
      />

      <CharcoalHeroCard className="space-y-3">
        <div className="flex items-center gap-2 text-[#B7C6C2]">
          <ShieldCheck className="h-4 w-4 text-[#CA0013]" />
          <span className="text-xs font-bold uppercase tracking-wider">Dietary & Allergy Guardrails</span>
        </div>
        <div className="text-sm font-bold text-white">
          Preference: {profile?.dietaryPreference || "Balanced"} · Allergies:{" "}
          {profile?.allergiesAndIntolerances || "None reported"}
        </div>
        <p className="text-xs text-[#B7C6C2]">
          Conditions: {profile?.existingConditions || "None reported"} · Work hours:{" "}
          {profile?.workSchedule || "Flexible"}
        </p>
      </CharcoalHeroCard>

      <SophisticatedCard className="space-y-4">
        <div>
          <SectionKicker>Configure Meal Plan</SectionKicker>
          <h2 className="text-lg font-extrabold text-[#171E19]">Nutrition Preferences</h2>
        </div>

        <div className="space-y-3">
          <div>
            <span className="text-xs font-bold text-[#56645C]">Nutrition Focus</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {DIET_GOALS.map((g) => (
                <SelectableChip
                  key={g}
                  label={g}
                  selected={goalFocus === g}
                  onClick={() => setGoalFocus(g)}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="text-xs font-bold text-[#56645C]">Meal Cadence</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {MEALS_PER_DAY.map((m) => (
                  <SelectableChip
                    key={m}
                    label={m}
                    selected={mealsPerDay === m}
                    onClick={() => setMealsPerDay(m)}
                  />
                ))}
              </div>
            </div>
            <div>
              <span className="text-xs font-bold text-[#56645C]">Prep Style</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {PREP_STYLES.map((p) => (
                  <SelectableChip
                    key={p}
                    label={p}
                    selected={prepStyle === p}
                    onClick={() => setPrepStyle(p)}
                  />
                ))}
              </div>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-[#56645C]">
              Extra Exclusions or Regional Cuisine Notes
            </span>
            <input
              type="text"
              value={exclusionsNotes}
              onChange={(e) => setExclusionsNotes(e.target.value)}
              placeholder="e.g., No shellfish, prefer Mediterranean or South Asian flavors"
              className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
            />
          </label>
        </div>

        {dietUiState.status === "error" ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#CA0013]/35 bg-[#FCE6E8] px-3.5 py-2.5 text-xs text-[#8C000E]">
            <span className="font-bold">{dietUiState.message}</span>
            <button type="button" onClick={dismissDietError} className="font-extrabold underline">
              Dismiss
            </button>
          </div>
        ) : null}

        <div className="flex justify-end">
          <VitalisPrimaryButton
            disabled={dietUiState.status === "loading"}
            icon={
              dietUiState.status === "loading" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )
            }
            onClick={() =>
              generateDietPlan({
                goalFocus,
                mealsPerDay,
                prepStyle,
                exclusionsNotes,
              })
            }
          >
            {dietUiState.status === "loading" ? "Generating Meal Plan…" : "Generate Diet Plan"}
          </VitalisPrimaryButton>
        </div>
      </SophisticatedCard>

      {dietPlan ? (
        <SophisticatedCard className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <SectionKicker>Saved Plan · {dietPlan.preferencesSummary}</SectionKicker>
              <h2 className="mt-1 text-xl font-extrabold text-[#171E19]">{dietPlan.title}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <VitalisSecondaryButton
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={() => handleExport(false)}
              >
                Export PDF
              </VitalisSecondaryButton>
              <VitalisSecondaryButton
                icon={<Share2 className="h-3.5 w-3.5" />}
                onClick={() => handleExport(true)}
              >
                Share
              </VitalisSecondaryButton>
            </div>
          </div>

          <p className="text-sm text-[#171E19] leading-relaxed">{dietPlan.overview}</p>

          {dietPlan.safetyGuidance ? (
            <div className="rounded-2xl border border-[#B46A00]/30 bg-[#F8EEDB] p-3.5 text-xs text-[#754400]">
              <span className="font-extrabold">Safety & Allergy Check:</span>{" "}
              {dietPlan.safetyGuidance}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {parsedDays.map((day, idx) => (
              <div
                key={`${day.dayLabel}_${idx}`}
                className="rounded-2xl border border-[#B7C6C2]/40 bg-white p-4 space-y-2"
              >
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#266F4B]">
                  {day.dayLabel}
                </div>
                <div className="text-base font-extrabold text-[#171E19]">{day.title}</div>
                <ul className="space-y-1 text-xs text-[#171E19]">
                  {day.details.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#CA0013]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                {day.note ? <p className="text-xs text-[#56645C] pt-1">{day.note}</p> : null}
              </div>
            ))}
          </div>

          {dietPlan.extraTip ? (
            <div className="rounded-2xl bg-[#E4EFE9] p-3.5 text-xs text-[#174B31]">
              <span className="font-extrabold">Hydration & Prep Tip:</span> {dietPlan.extraTip}
            </div>
          ) : null}
        </SophisticatedCard>
      ) : (
        <EmptyStateCard
          icon={<Utensils className="h-6 w-6" />}
          title="No meal plan saved yet"
          description="Choose your meal cadence and nutrition focus above to generate an allergy-aware 7-day meal plan."
        />
      )}

      <MedicalSafetyFooter isDemo={Boolean(profile?.isDemoProfile)} />
    </div>
  );
};
