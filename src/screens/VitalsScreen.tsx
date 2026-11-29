import React, { useMemo, useState } from "react";
import { Activity, Plus, Scale, Trash2 } from "lucide-react";
import { LogWeightDialog } from "../components/HealthPickersAndSchedules";
import {
  BmiSpectrumBar,
  CharcoalHeroCard,
  ClinicalStatusBadge,
  ClinicalTrendCanvas,
  ConfirmDeleteDialog,
  EmptyStateCard,
  MedicalSafetyFooter,
  ScreenDisplayHeader,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  VitalisPrimaryButton,
  type TrendPoint,
} from "../components/VitalisUi";
import { useVitalis } from "../store/VitalisContext";
import type { GlucoseContext, VitalMeasurement } from "../types/vitalis";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";

export const VitalsScreen: React.FC = () => {
  const { state, addVitalMeasurement, deleteVital } = useVitalis();
  const { profile, vitals } = state;

  const [weightDialogOpen, setWeightDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VitalMeasurement | null>(null);

  // Multi-field log form
  const [dateIso, setDateIso] = useState(ClinicalEvaluator.todayIso());
  const [timeText, setTimeText] = useState(ClinicalEvaluator.currentTimeHm());
  const [systolicInput, setSystolicInput] = useState("");
  const [diastolicInput, setDiastolicInput] = useState("");
  const [glucoseInput, setGlucoseInput] = useState("");
  const [glucoseContext, setGlucoseContext] = useState<GlucoseContext>("fasting");
  const [weightInput, setWeightInput] = useState("");
  const [heightInput, setHeightInput] = useState(
    profile?.heightCm ? String(profile.heightCm) : ""
  );
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Chart filters
  const [chartMetric, setChartMetric] = useState<"bp" | "glucose" | "weight">("bp");
  const [rangeDays, setRangeDays] = useState<7 | 30 | 9999>(30);

  const ageGroup = ClinicalEvaluator.resolveAgeGroup(profile?.ageYears);
  const latestWeight = vitals.find((v) => v.weightKg !== null) ?? null;
  const effectiveHeight = useMemo(() => {
    const h = Number(heightInput);
    if (!Number.isNaN(h) && h >= 60 && h <= 250) return h;
    return profile?.heightCm ?? null;
  }, [heightInput, profile?.heightCm]);

  const bmi = ClinicalEvaluator.computeBmi(latestWeight?.weightKg, effectiveHeight);
  const bmiStatus = ClinicalEvaluator.evaluateBmi(bmi, effectiveHeight, ageGroup);

  const handleAddReading = (e: React.FormEvent) => {
    e.preventDefault();
    const sys = systolicInput.trim() ? Number(systolicInput) : null;
    const dia = diastolicInput.trim() ? Number(diastolicInput) : null;
    const glu = glucoseInput.trim() ? Number(glucoseInput) : null;
    const wt = weightInput.trim() ? Number(weightInput) : null;
    const ht = heightInput.trim() ? Number(heightInput) : null;

    if ((sys !== null && dia === null) || (sys === null && dia !== null)) {
      setFormError("Please enter both systolic and diastolic blood pressure values.");
      return;
    }
    if (sys === null && glu === null && wt === null) {
      setFormError("Enter at least one measurement (Blood Pressure, Glucose, or Weight).");
      return;
    }
    if (
      (sys !== null && (Number.isNaN(sys) || sys < 50 || sys > 280)) ||
      (dia !== null && (Number.isNaN(dia) || dia < 30 || dia > 180))
    ) {
      setFormError("Blood pressure values look out of physiological range.");
      return;
    }
    if (glu !== null && (Number.isNaN(glu) || glu < 1 || glu > 45)) {
      setFormError("Glucose must be in mmol/L (1.0–45.0).");
      return;
    }
    if (wt !== null && (Number.isNaN(wt) || wt < 20 || wt > 350)) {
      setFormError("Weight must be between 20 and 350 kg.");
      return;
    }

    setFormError(null);
    addVitalMeasurement({
      dateIso,
      timeText,
      systolicBp: sys,
      diastolicBp: dia,
      glucoseMmol: glu,
      glucoseContext,
      weightKg: wt,
      heightCmUpdate: ht !== null && !Number.isNaN(ht) && ht >= 60 && ht <= 250 ? ht : null,
      note,
    });
    setSystolicInput("");
    setDiastolicInput("");
    setGlucoseInput("");
    setWeightInput("");
    setNote("");
  };

  const trendPoints = useMemo<TrendPoint[]>(() => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - rangeDays);
    const cutoffIso = rangeDays >= 9999 ? "" : cutoffDate.toISOString().slice(0, 10);

    const filtered = [...vitals]
      .filter((v) => !cutoffIso || v.dateIso >= cutoffIso)
      .reverse();

    if (chartMetric === "bp") {
      return filtered
        .filter((v) => v.systolicBp !== null && v.diastolicBp !== null)
        .map((v) => ({
          label: ClinicalEvaluator.formatReadableDate(v.dateIso).slice(0, 6),
          value: Number(v.systolicBp),
          secondaryValue: Number(v.diastolicBp),
          detailText: `${ClinicalEvaluator.formatReadableDate(v.dateIso)} · ${v.systolicBp}/${v.diastolicBp} mmHg`,
        }));
    }
    if (chartMetric === "glucose") {
      return filtered
        .filter((v) => v.glucoseMmol !== null)
        .map((v) => ({
          label: ClinicalEvaluator.formatReadableDate(v.dateIso).slice(0, 6),
          value: Number(v.glucoseMmol),
          detailText: `${ClinicalEvaluator.formatReadableDate(v.dateIso)} · ${v.glucoseMmol} mmol/L (${ClinicalEvaluator.formatGlucoseContext(v.glucoseContext)})`,
        }));
    }
    return filtered
      .filter((v) => v.weightKg !== null)
      .map((v) => ({
        label: ClinicalEvaluator.formatReadableDate(v.dateIso).slice(0, 6),
        value: Number(v.weightKg),
        detailText: `${ClinicalEvaluator.formatReadableDate(v.dateIso)} · ${v.weightKg} kg`,
      }));
  }, [chartMetric, rangeDays, vitals]);

  return (
    <div className="space-y-6">
      <ScreenDisplayHeader
        kicker="Vitals & Body Composition"
        title="Vitals & Weight Tracker"
        subtitle="Log blood pressure, glucose, and weight locally. Extreme readings trigger immediate safety alerts."
        actions={
          <VitalisPrimaryButton
            icon={<Scale className="h-4 w-4" />}
            onClick={() => setWeightDialogOpen(true)}
          >
            Quick Weight Entry
          </VitalisPrimaryButton>
        }
      />

      {/* Quick Weight + BMI Spectrum Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CharcoalHeroCard className="flex flex-col justify-between space-y-4">
          <div>
            <SectionKicker dark>Current Weight</SectionKicker>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tabular-nums text-white">
                {latestWeight?.weightKg ?? "—"}
              </span>
              <span className="text-base font-bold text-[#B7C6C2]">kg</span>
            </div>
            <p className="mt-1 text-xs text-[#B7C6C2]">
              {latestWeight
                ? `Last recorded ${ClinicalEvaluator.formatReadableDate(latestWeight.dateIso)} at ${latestWeight.timeText}`
                : "No weight entries recorded yet."}
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
            <span className="text-xs text-[#B7C6C2]">
              Height: {effectiveHeight ? `${effectiveHeight} cm` : "Not set"}
            </span>
            <button
              type="button"
              onClick={() => setWeightDialogOpen(true)}
              className="rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-[#171E19] hover:bg-[#EEEBE3]"
            >
              Update Weight
            </button>
          </div>
        </CharcoalHeroCard>

        <SophisticatedCard className="space-y-3">
          <div className="flex items-center justify-between">
            <SectionKicker>Body Mass Index · {ageGroup.label}</SectionKicker>
          </div>
          {bmi !== null ? (
            <BmiSpectrumBar
              bmi={bmi}
              status={bmiStatus}
              isTeen={ageGroup.key === "TEENAGER"}
            />
          ) : (
            <p className="text-sm text-[#56645C] py-4">{bmiStatus.detail}</p>
          )}
        </SophisticatedCard>
      </div>

      {/* Log New Reading Form */}
      <SophisticatedCard>
        <form onSubmit={handleAddReading} className="space-y-4">
          <div>
            <SectionKicker>New Entry</SectionKicker>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#171E19]">
              Log Blood Pressure, Glucose or Weight
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Date</span>
              <input
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-xs font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Time</span>
              <input
                type="time"
                value={timeText}
                onChange={(e) => setTimeText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-xs font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Systolic (mmHg)</span>
              <input
                type="number"
                value={systolicInput}
                onChange={(e) => setSystolicInput(e.target.value)}
                placeholder="120"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Diastolic (mmHg)</span>
              <input
                type="number"
                value={diastolicInput}
                onChange={(e) => setDiastolicInput(e.target.value)}
                placeholder="80"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Blood Glucose (mmol/L)</span>
              <input
                type="number"
                step="0.1"
                value={glucoseInput}
                onChange={(e) => setGlucoseInput(e.target.value)}
                placeholder="5.2"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Weight (kg)</span>
              <input
                type="number"
                step="0.1"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="72.4"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Height Sync (cm)</span>
              <input
                type="number"
                step="0.5"
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
                placeholder="176"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
              />
            </label>
          </div>

          <div>
            <span className="text-xs font-bold text-[#56645C]">Glucose Timing Context</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(
                [
                  { id: "fasting", label: "Fasting" },
                  { id: "post_meal", label: "2h Post-Meal" },
                  { id: "random", label: "Random" },
                ] as const
              ).map((opt) => (
                <SelectableChip
                  key={opt.id}
                  label={opt.label}
                  selected={glucoseContext === opt.id}
                  onClick={() => setGlucoseContext(opt.id)}
                />
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-[#56645C]">Context Note</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Seated after 5 min rest, before breakfast"
              className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3.5 py-2 text-sm text-[#171E19]"
            />
          </label>

          {formError ? <p className="text-xs font-bold text-[#CA0013]">{formError}</p> : null}

          <div className="flex justify-end">
            <VitalisPrimaryButton type="submit" icon={<Plus className="h-4 w-4" />}>
              Save Measurement
            </VitalisPrimaryButton>
          </div>
        </form>
      </SophisticatedCard>

      {/* Longitudinal Trends */}
      <SophisticatedCard className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SectionKicker>Interactive Chart</SectionKicker>
            <h2 className="text-lg font-extrabold text-[#171E19]">Longitudinal Vitals Trend</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full bg-[#EEEBE3] p-1">
              {(
                [
                  { id: "bp", label: "BP" },
                  { id: "glucose", label: "Glucose" },
                  { id: "weight", label: "Weight" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMetric(m.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    chartMetric === m.id ? "bg-[#171E19] text-white" : "text-[#56645C]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="flex rounded-full bg-[#EEEBE3] p-1">
              {(
                [
                  { days: 7, label: "7d" },
                  { days: 30, label: "30d" },
                  { days: 9999, label: "All" },
                ] as const
              ).map((r) => (
                <button
                  key={r.days}
                  type="button"
                  onClick={() => setRangeDays(r.days)}
                  className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
                    rangeDays === r.days ? "bg-[#CA0013] text-white" : "text-[#56645C]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <ClinicalTrendCanvas
          points={trendPoints}
          unit={chartMetric === "bp" ? "mmHg" : chartMetric === "glucose" ? "mmol/L" : "kg"}
          primaryLabel={
            chartMetric === "bp" ? "Systolic" : chartMetric === "glucose" ? "Glucose" : "Weight"
          }
          secondaryLabel="Diastolic"
          thresholdLine={chartMetric === "bp" ? 135 : chartMetric === "glucose" ? 5.5 : null}
          thresholdLabel={
            chartMetric === "bp" ? "Home target 135" : chartMetric === "glucose" ? "Fasting 5.5" : null
          }
        />
      </SophisticatedCard>

      {/* Measurement History */}
      <SophisticatedCard className="space-y-4">
        <div>
          <SectionKicker>Recorded Entries ({vitals.length})</SectionKicker>
          <h2 className="text-lg font-extrabold text-[#171E19]">Measurement History</h2>
        </div>

        {vitals.length === 0 ? (
          <EmptyStateCard
            icon={<Activity className="h-6 w-6" />}
            title="No vitals recorded yet"
            description="Add your blood pressure, glucose, or weight above to start tracking your clinical trends."
          />
        ) : (
          <div className="space-y-2.5">
            {vitals.map((v) => {
              const bpEval =
                v.systolicBp !== null && v.diastolicBp !== null
                  ? ClinicalEvaluator.evaluateBloodPressure(v.systolicBp, v.diastolicBp, ageGroup)
                  : null;
              const gluEval =
                v.glucoseMmol !== null
                  ? ClinicalEvaluator.evaluateGlucose(v.glucoseMmol, v.glucoseContext, ageGroup)
                  : null;
              return (
                <div
                  key={v.id}
                  className="flex flex-col gap-2 rounded-2xl border border-[#B7C6C2]/35 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#56645C] tabular-nums">
                      <span>{ClinicalEvaluator.formatReadableDate(v.dateIso)}</span>
                      <span>·</span>
                      <span>{v.timeText}</span>
                      {v.isDemo ? <span className="text-[#B46A00]">· Sample Demo</span> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm font-extrabold text-[#171E19] tabular-nums">
                      {v.systolicBp !== null && v.diastolicBp !== null ? (
                        <span>BP {v.systolicBp}/{v.diastolicBp} mmHg</span>
                      ) : null}
                      {v.glucoseMmol !== null ? (
                        <span>
                          Glucose {v.glucoseMmol} mmol/L ({ClinicalEvaluator.formatGlucoseContext(v.glucoseContext)})
                        </span>
                      ) : null}
                      {v.weightKg !== null ? <span>Weight {v.weightKg} kg</span> : null}
                    </div>
                    {v.note ? <p className="text-xs text-[#56645C]">{v.note}</p> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {bpEval ? <ClinicalStatusBadge tone={bpEval.tone} label={bpEval.label} /> : null}
                    {gluEval ? <ClinicalStatusBadge tone={gluEval.tone} label={gluEval.label} /> : null}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(v)}
                      aria-label="Delete vital entry"
                      className="rounded-lg p-2 text-[#56645C] hover:bg-[#FCE6E8] hover:text-[#CA0013]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SophisticatedCard>

      <MedicalSafetyFooter isDemo={Boolean(profile?.isDemoProfile)} />

      <LogWeightDialog
        open={weightDialogOpen}
        latestWeightKg={latestWeight?.weightKg ?? null}
        currentHeightCm={profile?.heightCm ?? null}
        ageYears={profile?.ageYears ?? null}
        onClose={() => setWeightDialogOpen(false)}
        onSave={({ dateIso: d, timeText: t, weightKg, heightCmUpdate, note: n }) => {
          addVitalMeasurement({
            dateIso: d,
            timeText: t,
            systolicBp: null,
            diastolicBp: null,
            glucoseMmol: null,
            glucoseContext: "fasting",
            weightKg,
            heightCmUpdate,
            note: n,
          });
        }}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete Measurement?"
        description="This removes the selected reading permanently from your local health log."
        onConfirm={() => {
          if (deleteTarget) deleteVital(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
