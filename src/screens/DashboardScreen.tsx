import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  Bell,
  Bot,
  Check,
  ChevronRight,
  ClipboardList,
  Dumbbell,
  FileText,
  MapPin,
  Pill,
  Scale,
  Stethoscope,
  Utensils,
} from "lucide-react";
import { LogWeightDialog } from "../components/HealthPickersAndSchedules";
import {
  CharcoalHeroCard,
  ClinicalStatusBadge,
  ClinicalTrendCanvas,
  ConfirmDeleteDialog,
  DemoDataBanner,
  EmergencyAlertBanner,
  MedicalSafetyFooter,
  SectionKicker,
  SophisticatedCard,
  SophisticatedNestedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
  type TrendPoint,
} from "../components/VitalisUi";
import { useVitalis } from "../store/VitalisContext";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";

export const DashboardScreen: React.FC = () => {
  const {
    state,
    setRoute,
    openReportsPage,
    openMedicationsPage,
    urgentVitalAlert,
    dismissUrgentVitalAlert,
    addVitalMeasurement,
    logMedicationDose,
    wipeAllData,
  } = useVitalis();

  const [weightDialogOpen, setWeightDialogOpen] = useState(false);
  const [clearDemoConfirm, setClearDemoConfirm] = useState(false);
  const [trendMetric, setTrendMetric] = useState<"bp" | "glucose" | "weight">("bp");

  const { profile, vitals, reports, biomarkers, medications, doseLogs, reminders } = state;
  const ageGroup = ClinicalEvaluator.resolveAgeGroup(profile?.ageYears);
  const todayIso = ClinicalEvaluator.todayIso();

  const latestBpVital = useMemo(
    () => vitals.find((v) => v.systolicBp !== null && v.diastolicBp !== null) ?? null,
    [vitals]
  );
  const latestGluVital = useMemo(
    () => vitals.find((v) => v.glucoseMmol !== null) ?? null,
    [vitals]
  );
  const latestWeightVital = useMemo(
    () => vitals.find((v) => v.weightKg !== null) ?? null,
    [vitals]
  );

  const bpStatus = ClinicalEvaluator.evaluateBloodPressure(
    latestBpVital?.systolicBp ?? null,
    latestBpVital?.diastolicBp ?? null,
    ageGroup
  );
  const gluStatus = ClinicalEvaluator.evaluateGlucose(
    latestGluVital?.glucoseMmol ?? null,
    latestGluVital?.glucoseContext ?? "fasting",
    ageGroup
  );
  const bmi = ClinicalEvaluator.computeBmi(latestWeightVital?.weightKg, profile?.heightCm);
  const bmiStatus = ClinicalEvaluator.evaluateBmi(bmi, profile?.heightCm, ageGroup);

  const activeMeds = useMemo(() => medications.filter((m) => m.isActive), [medications]);
  const flaggedBiomarkers = useMemo(
    () => biomarkers.filter((b) => b.labFlag !== "NORMAL"),
    [biomarkers]
  );
  const openReminders = useMemo(() => reminders.filter((r) => !r.isCompleted), [reminders]);

  const trendPoints = useMemo<TrendPoint[]>(() => {
    const chron = [...vitals].reverse();
    if (trendMetric === "bp") {
      return chron
        .filter((v) => v.systolicBp !== null && v.diastolicBp !== null)
        .slice(-14)
        .map((v) => ({
          label: ClinicalEvaluator.formatReadableDate(v.dateIso).slice(0, 6),
          value: Number(v.systolicBp),
          secondaryValue: Number(v.diastolicBp),
          detailText: `${ClinicalEvaluator.formatReadableDate(v.dateIso)} · ${v.systolicBp}/${v.diastolicBp} mmHg`,
        }));
    }
    if (trendMetric === "glucose") {
      return chron
        .filter((v) => v.glucoseMmol !== null)
        .slice(-14)
        .map((v) => ({
          label: ClinicalEvaluator.formatReadableDate(v.dateIso).slice(0, 6),
          value: Number(v.glucoseMmol),
          detailText: `${ClinicalEvaluator.formatReadableDate(v.dateIso)} · ${v.glucoseMmol} mmol/L (${ClinicalEvaluator.formatGlucoseContext(v.glucoseContext)})`,
        }));
    }
    return chron
      .filter((v) => v.weightKg !== null)
      .slice(-14)
      .map((v) => ({
        label: ClinicalEvaluator.formatReadableDate(v.dateIso).slice(0, 6),
        value: Number(v.weightKg),
        detailText: `${ClinicalEvaluator.formatReadableDate(v.dateIso)} · ${v.weightKg} kg`,
      }));
  }, [trendMetric, vitals]);

  const timelineItems = useMemo(() => {
    const items: Array<{ id: string; dateIso: string; title: string; subtitle: string; kind: string }> = [];
    vitals.slice(0, 4).forEach((v) => {
      const parts: string[] = [];
      if (v.systolicBp !== null && v.diastolicBp !== null) parts.push(`BP ${v.systolicBp}/${v.diastolicBp}`);
      if (v.glucoseMmol !== null) parts.push(`Glucose ${v.glucoseMmol}`);
      if (v.weightKg !== null) parts.push(`${v.weightKg} kg`);
      items.push({
        id: `v_${v.id}`,
        dateIso: v.dateIso,
        title: parts.join(" · ") || "Vital Measurement",
        subtitle: v.note || `${v.timeText} local log`,
        kind: "Vitals",
      });
    });
    reports.slice(0, 3).forEach((r) => {
      items.push({
        id: `r_${r.id}`,
        dateIso: r.reportDateIso,
        title: r.title,
        subtitle: `${r.labSource} · Verified medical report`,
        kind: "Report",
      });
    });
    return items.sort((a, b) => b.dateIso.localeCompare(a.dateIso)).slice(0, 6);
  }, [reports, vitals]);

  const displayName = profile?.displayName?.trim() || "Welcome back";

  return (
    <div className="space-y-6">
      {profile?.isDemoProfile ? (
        <DemoDataBanner onClearDemo={() => setClearDemoConfirm(true)} />
      ) : null}

      {urgentVitalAlert ? (
        <EmergencyAlertBanner
          title={urgentVitalAlert.title}
          guidance={urgentVitalAlert.guidance}
          action={
            <button
              type="button"
              onClick={() => setRoute("care_locator")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#CA0013] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#A3000F]"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Find Nearby Urgent Care & Hospitals</span>
            </button>
          }
          onDismiss={dismissUrgentVitalAlert}
        />
      ) : null}

      {/* Charcoal Hero Command Center */}
      <CharcoalHeroCard className="space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <SectionKicker dark>
              {profile?.displayName ? "Personal Health Command Center" : "Offline Health Vault"}
            </SectionKicker>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {displayName}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#B7C6C2]">
              {ageGroup.label}
              {profile?.countryRegion ? ` · ${profile.countryRegion}` : ""}
              {profile?.existingConditions ? ` · ${profile.existingConditions}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <VitalisPrimaryButton
              icon={<Scale className="h-4 w-4" />}
              onClick={() => setWeightDialogOpen(true)}
            >
              Quick Weight
            </VitalisPrimaryButton>
            <button
              type="button"
              onClick={() => setRoute("consultation_brief")}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#212B24] px-4 py-2 text-sm font-bold text-white hover:bg-[#2E3A32] transition-colors"
            >
              <Stethoscope className="h-4 w-4 text-[#B7C6C2]" />
              <span>Doctor Brief</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => openReportsPage({ focusFlagged: false })}
            className="group rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition-all hover:border-white/25 hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wider text-[#B7C6C2]">
              <span>Verified Reports</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-70 transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="mt-1 text-xl font-extrabold tabular-nums text-white">
              {reports.length}
            </div>
          </button>

          <button
            type="button"
            onClick={() => openMedicationsPage("medications")}
            className="group rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition-all hover:border-white/25 hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wider text-[#B7C6C2]">
              <span>Active Meds</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-70 transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="mt-1 text-xl font-extrabold tabular-nums text-white">
              {activeMeds.length}
            </div>
          </button>

          <button
            type="button"
            onClick={() => openReportsPage({ focusFlagged: true })}
            className="group rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition-all hover:border-[#CA0013]/70 hover:bg-[#CA0013]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wider text-[#B7C6C2]">
              <span>Flagged Labs</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-70 transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="mt-1 text-xl font-extrabold tabular-nums text-white">
              {flaggedBiomarkers.length}
            </div>
          </button>

          <button
            type="button"
            onClick={() => openMedicationsPage("reminders")}
            className="group rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition-all hover:border-white/25 hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wider text-[#B7C6C2]">
              <span>Open Reminders</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-70 transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="mt-1 text-xl font-extrabold tabular-nums text-white">
              {openReminders.length}
            </div>
          </button>
        </div>
      </CharcoalHeroCard>

      {/* AI Feature Launchers */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SophisticatedNestedCard onClick={() => setRoute("assistant")} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#171E19] text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#171E19]">AI Health Chatbot</div>
              <div className="text-xs text-[#56645C]">Grounded in your verified history</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#56645C]" />
        </SophisticatedNestedCard>

        <SophisticatedNestedCard onClick={() => setRoute("care_locator")} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E6ECEA] text-[#171E19]">
              <MapPin className="h-5 w-5 text-[#CA0013]" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#171E19]">Find Nearby Care</div>
              <div className="text-xs text-[#56645C]">Clinics, medical centers & hospitals</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#56645C]" />
        </SophisticatedNestedCard>

        <SophisticatedNestedCard onClick={() => setRoute("workout_planner")} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCE6E8] text-[#CA0013]">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#171E19]">AI Workout Planner</div>
              <div className="text-xs text-[#56645C]">
                {state.workoutPlan ? "Plan saved · Tap to view" : "Injury & schedule aware"}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#56645C]" />
        </SophisticatedNestedCard>

        <SophisticatedNestedCard onClick={() => setRoute("diet_planner")} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E4EFE9] text-[#266F4B]">
              <Utensils className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#171E19]">AI Diet Planner</div>
              <div className="text-xs text-[#56645C]">
                {state.dietPlan ? "Meal plan ready · Tap to view" : "Allergy & lab aware"}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#56645C]" />
        </SophisticatedNestedCard>
      </div>

      {/* 4 Core Metric KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SophisticatedCard className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#56645C]">
              Blood Pressure
            </span>
            <Activity className="h-4 w-4 text-[#CA0013]" />
          </div>
          <div className="text-2xl font-extrabold text-[#171E19] tabular-nums">
            {latestBpVital
              ? `${latestBpVital.systolicBp}/${latestBpVital.diastolicBp}`
              : "— / —"}
            <span className="ml-1 text-xs font-bold text-[#56645C]">mmHg</span>
          </div>
          <ClinicalStatusBadge tone={bpStatus.tone} label={bpStatus.label} />
          <p className="text-xs text-[#56645C] leading-snug">{bpStatus.detail}</p>
        </SophisticatedCard>

        <SophisticatedCard className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#56645C]">
              Blood Glucose
            </span>
            <Activity className="h-4 w-4 text-[#266F4B]" />
          </div>
          <div className="text-2xl font-extrabold text-[#171E19] tabular-nums">
            {latestGluVital ? latestGluVital.glucoseMmol : "—"}
            <span className="ml-1 text-xs font-bold text-[#56645C]">mmol/L</span>
          </div>
          <ClinicalStatusBadge tone={gluStatus.tone} label={gluStatus.label} />
          <p className="text-xs text-[#56645C] leading-snug">{gluStatus.detail}</p>
        </SophisticatedCard>

        <SophisticatedCard className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#56645C]">
              Weight & BMI
            </span>
            <Scale className="h-4 w-4 text-[#171E19]" />
          </div>
          <div className="text-2xl font-extrabold text-[#171E19] tabular-nums">
            {latestWeightVital ? `${latestWeightVital.weightKg} kg` : "—"}
            {bmi !== null ? (
              <span className="ml-2 text-sm font-bold text-[#56645C]">BMI {bmi}</span>
            ) : null}
          </div>
          <ClinicalStatusBadge tone={bmiStatus.tone} label={bmiStatus.label} />
          <p className="text-xs text-[#56645C] leading-snug">{bmiStatus.detail}</p>
        </SophisticatedCard>

        <SophisticatedCard className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#56645C]">
              Labs & Meds
            </span>
            <FileText className="h-4 w-4 text-[#B46A00]" />
          </div>
          <div className="text-2xl font-extrabold text-[#171E19] tabular-nums">
            {biomarkers.length}
            <span className="ml-1 text-xs font-bold text-[#56645C]">biomarkers</span>
          </div>
          <ClinicalStatusBadge
            tone={flaggedBiomarkers.length > 0 ? "WATCH" : "OK"}
            label={
              flaggedBiomarkers.length > 0
                ? `${flaggedBiomarkers.length} flagged`
                : "No flags"
            }
          />
          <button
            type="button"
            onClick={() => openReportsPage({ focusFlagged: flaggedBiomarkers.length > 0 })}
            className="text-xs font-extrabold text-[#CA0013] hover:underline"
          >
            {flaggedBiomarkers.length > 0 ? "Inspect flagged labs →" : "Review reports & upload →"}
          </button>
        </SophisticatedCard>
      </div>

      {/* Interactive Longitudinal Trend Chart */}
      <SophisticatedCard className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SectionKicker>Longitudinal History</SectionKicker>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#171E19]">
              Vitals Trend Overview
            </h2>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-[#EEEBE3] p-1">
            {(
              [
                { id: "bp", label: "Blood Pressure" },
                { id: "glucose", label: "Glucose" },
                { id: "weight", label: "Weight" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTrendMetric(item.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  trendMetric === item.id
                    ? "bg-[#171E19] text-white"
                    : "text-[#56645C] hover:text-[#171E19]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <ClinicalTrendCanvas
          points={trendPoints}
          unit={trendMetric === "bp" ? "mmHg" : trendMetric === "glucose" ? "mmol/L" : "kg"}
          primaryLabel={
            trendMetric === "bp" ? "Systolic" : trendMetric === "glucose" ? "Glucose" : "Weight"
          }
          secondaryLabel="Diastolic"
          thresholdLine={trendMetric === "bp" ? 135 : trendMetric === "glucose" ? 5.5 : null}
          thresholdLabel={
            trendMetric === "bp"
              ? "Home target 135 mmHg"
              : trendMetric === "glucose"
                ? "Fasting ref 5.5"
                : null
          }
          emptyMessage="Log vitals in the Vitals tab to plot your longitudinal trend."
        />
      </SophisticatedCard>

      {/* Two-Column Action & Timeline Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Today's Medications Quick Check */}
        <SophisticatedCard className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <SectionKicker>Daily Adherence</SectionKicker>
              <h2 className="text-lg font-extrabold text-[#171E19]">Today&apos;s Medications</h2>
            </div>
            <VitalisSecondaryButton onClick={() => openMedicationsPage("medications")}>
              Manage
            </VitalisSecondaryButton>
          </div>

          {activeMeds.length === 0 ? (
            <p className="text-sm text-[#56645C]">
              No active medications scheduled. Add prescriptions in the Meds tab.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeMeds.map((med) => {
                const todayLog = doseLogs.find(
                  (d) => d.medicationId === med.id && d.dateIso === todayIso
                );
                const isTaken = todayLog?.status === "TAKEN";
                return (
                  <div
                    key={med.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#B7C6C2]/35 bg-white px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <Pill className="h-4 w-4 text-[#CA0013] shrink-0" />
                      <div>
                        <div className="text-sm font-extrabold text-[#171E19]">
                          {med.name} · {med.dosage}
                        </div>
                        <div className="text-xs text-[#56645C]">
                          {med.frequency} · {med.timingLabel}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => logMedicationDose(med.id, todayIso, "TAKEN")}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold transition-colors ${
                        isTaken
                          ? "bg-[#266F4B] text-white"
                          : "border border-[#B7C6C2] bg-[#EEEBE3]/70 text-[#171E19] hover:bg-[#E4EFE9]"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isTaken ? "Taken" : "Mark Taken"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </SophisticatedCard>

        {/* Attention & Reminders */}
        <SophisticatedCard className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <SectionKicker>Clinical Priorities</SectionKicker>
              <h2 className="text-lg font-extrabold text-[#171E19]">Attention & Reminders</h2>
            </div>
            <VitalisSecondaryButton onClick={() => openMedicationsPage("reminders")}>
              View All
            </VitalisSecondaryButton>
          </div>

          {flaggedBiomarkers.length === 0 && openReminders.length === 0 ? (
            <p className="text-sm text-[#56645C]">
              Everything looks clear — no flagged biomarkers or overdue reminders.
            </p>
          ) : (
            <div className="space-y-2.5">
              {flaggedBiomarkers.slice(0, 3).map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => openReportsPage({ focusFlagged: true, biomarkerName: bm.testName })}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#CA0013]/25 bg-[#FCE6E8]/45 px-3.5 py-2.5 text-left transition-colors hover:bg-[#FCE6E8]/80"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="h-4 w-4 text-[#CA0013] shrink-0" />
                    <div>
                      <div className="text-sm font-extrabold text-[#171E19]">{bm.testName}</div>
                      <div className="text-xs text-[#56645C] tabular-nums">
                        {bm.valueText} {bm.unit} · Ref {bm.referenceRangeText}
                      </div>
                    </div>
                  </div>
                  <ClinicalStatusBadge
                    tone={ClinicalEvaluator.toneForLabFlag(bm.labFlag)}
                    label={bm.labFlag}
                  />
                </button>
              ))}
              {openReminders.slice(0, 3).map((rem) => (
                <button
                  key={rem.id}
                  type="button"
                  onClick={() => openMedicationsPage("reminders")}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#B7C6C2]/35 bg-white px-3.5 py-2.5 text-left transition-colors hover:bg-[#EEEBE3]/60"
                >
                  <div className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 text-[#B46A00] shrink-0" />
                    <div>
                      <div className="text-sm font-extrabold text-[#171E19]">{rem.title}</div>
                      <div className="text-xs text-[#56645C] tabular-nums">
                        {rem.category} · Due {ClinicalEvaluator.formatReadableDate(rem.dueDateIso)}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#56645C] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </SophisticatedCard>
      </div>

      {/* Recent Health Timeline */}
      <SophisticatedCard className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <SectionKicker>Chronological Log</SectionKicker>
            <h2 className="text-lg font-extrabold text-[#171E19]">Recent Health Timeline</h2>
          </div>
          <ClipboardList className="h-5 w-5 text-[#56645C]" />
        </div>
        {timelineItems.length === 0 ? (
          <p className="text-sm text-[#56645C]">
            Log a vital reading or verify a lab report to start building your timeline.
          </p>
        ) : (
          <div className="divide-y divide-[#B7C6C2]/25">
            {timelineItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <div className="text-sm font-bold text-[#171E19]">{item.title}</div>
                  <div className="text-xs text-[#56645C]">{item.subtitle}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold text-[#171E19] tabular-nums">
                    {ClinicalEvaluator.formatReadableDate(item.dateIso)}
                  </div>
                  <div className="text-[11px] font-semibold text-[#56645C]">{item.kind}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SophisticatedCard>

      <MedicalSafetyFooter isDemo={Boolean(profile?.isDemoProfile)} />

      <LogWeightDialog
        open={weightDialogOpen}
        latestWeightKg={latestWeightVital?.weightKg ?? null}
        currentHeightCm={profile?.heightCm ?? null}
        ageYears={profile?.ageYears ?? null}
        onClose={() => setWeightDialogOpen(false)}
        onSave={({ dateIso, timeText, weightKg, heightCmUpdate, note }) => {
          addVitalMeasurement({
            dateIso,
            timeText,
            systolicBp: null,
            diastolicBp: null,
            glucoseMmol: null,
            glucoseContext: "fasting",
            weightKg,
            heightCmUpdate,
            note,
          });
        }}
      />

      <ConfirmDeleteDialog
        open={clearDemoConfirm}
        title="Clear Sample Demonstration Data?"
        description="This removes the fictional Alex Mercer sample profile, vitals, labs, medications, and reminders so you can start with your own empty health vault."
        confirmLabel="Clear Sample Data"
        onConfirm={() => {
          setClearDemoConfirm(false);
          wipeAllData();
        }}
        onCancel={() => setClearDemoConfirm(false)}
      />
    </div>
  );
};
