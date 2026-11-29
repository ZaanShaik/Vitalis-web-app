import React, { useEffect, useState } from "react";
import { Calendar, ChevronDown, ChevronUp, Clock, Plus, Scale, X } from "lucide-react";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";
import {
  ClinicalStatusBadge,
  SophisticatedNestedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "./VitalisUi";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const HALF_HOUR_OPTIONS: string[] = [];
for (let h = 0; h < 24; h += 1) {
  for (const m of [0, 30]) {
    HALF_HOUR_OPTIONS.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
}

interface DayHours {
  day: (typeof WEEK_DAYS)[number];
  isWorking: boolean;
  startHm: string;
  endHm: string;
}

function defaultWeekHours(): DayHours[] {
  return WEEK_DAYS.map((day, i) => ({
    day,
    isWorking: i < 5,
    startHm: "09:00",
    endHm: "17:00",
  }));
}

function parseWorkSchedule(raw: string): DayHours[] {
  const base = defaultWeekHours();
  if (!raw.trim()) return base;

  const chunks = raw.split(/[;\n]/).map((c) => c.trim()).filter(Boolean);
  for (const chunk of chunks) {
    const colonIdx = chunk.indexOf(":");
    if (colonIdx === -1) continue;
    const dayKey = chunk.slice(0, colonIdx).trim().slice(0, 3).toLowerCase();
    const rest = chunk.slice(colonIdx + 1).trim();
    const idx = base.findIndex((d) => d.day.toLowerCase() === dayKey);
    if (idx === -1) continue;
    if (/off/i.test(rest)) {
      base[idx] = { ...base[idx], isWorking: false };
    } else {
      const m = rest.match(/(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})/);
      if (m) {
        base[idx] = { ...base[idx], isWorking: true, startHm: m[1], endHm: m[2] };
      }
    }
  }
  return base;
}

function serializeWorkSchedule(days: DayHours[]): string {
  return days
    .map((d) => (d.isWorking ? `${d.day}: ${d.startHm}-${d.endHm}` : `${d.day}: Off`))
    .join("; ");
}

function summarizeWorkSchedule(days: DayHours[]): string {
  const active = days.filter((d) => d.isWorking);
  if (active.length === 0) return "Flexible / Not working";
  const sameHours = active.every(
    (d) => d.startHm === active[0].startHm && d.endHm === active[0].endHm
  );
  if (sameHours) {
    if (active.length === 5 && active[0].day === "Mon" && active[4].day === "Fri") {
      return `Mon–Fri · ${active[0].startHm}–${active[0].endHm}`;
    }
    if (active.length === 7) {
      return `Daily · ${active[0].startHm}–${active[0].endHm}`;
    }
    return `${active.map((d) => d.day).join(", ")} · ${active[0].startHm}–${active[0].endHm}`;
  }
  return `${active.length} working days configured`;
}

export const WorkScheduleGmbDropdown: React.FC<{
  value: string;
  onChange: (serialized: string) => void;
}> = ({ value, onChange }) => {
  const [expanded, setExpanded] = useState(false);
  const [days, setDays] = useState<DayHours[]>(() => parseWorkSchedule(value));

  useEffect(() => {
    setDays(parseWorkSchedule(value));
  }, [value]);

  const updateDays = (next: DayHours[]) => {
    setDays(next);
    onChange(serializeWorkSchedule(next));
  };

  return (
    <SophisticatedNestedCard className="space-y-3">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#56645C]">
            Work / Daily Schedule
          </div>
          <div className="mt-0.5 text-sm font-extrabold text-[#171E19] tabular-nums">
            {summarizeWorkSchedule(days)}
          </div>
        </div>
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E6ECEA] text-[#171E19]">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {expanded ? (
        <div className="space-y-3 border-t border-[#B7C6C2]/30 pt-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                updateDays(
                  WEEK_DAYS.map((day, i) => ({
                    day,
                    isWorking: i < 5,
                    startHm: "09:00",
                    endHm: "17:00",
                  }))
                )
              }
              className="rounded-full border border-[#B7C6C2] bg-[#EEEBE3]/60 px-3 py-1 text-xs font-bold text-[#171E19] hover:bg-[#E6ECEA]"
            >
              Mon–Fri 09:00–17:00
            </button>
            <button
              type="button"
              onClick={() =>
                updateDays(
                  WEEK_DAYS.map((day, i) => ({
                    day,
                    isWorking: i < 6,
                    startHm: "09:00",
                    endHm: "18:00",
                  }))
                )
              }
              className="rounded-full border border-[#B7C6C2] bg-[#EEEBE3]/60 px-3 py-1 text-xs font-bold text-[#171E19] hover:bg-[#E6ECEA]"
            >
              Mon–Sat 09:00–18:00
            </button>
            <button
              type="button"
              onClick={() => {
                const mon = days[0];
                updateDays(
                  days.map((d, idx) =>
                    idx < 5 ? { ...d, isWorking: true, startHm: mon.startHm, endHm: mon.endHm } : d
                  )
                );
              }}
              className="rounded-full border border-[#B7C6C2] bg-white px-3 py-1 text-xs font-bold text-[#56645C] hover:bg-[#E6ECEA]"
            >
              Apply Mon to Mon–Fri
            </button>
          </div>

          <div className="space-y-2">
            {days.map((d, idx) => (
              <div
                key={d.day}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EEEBE3]/50 px-3 py-2"
              >
                <label className="flex items-center gap-2.5 text-sm font-bold text-[#171E19] min-w-[84px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={d.isWorking}
                    onChange={(e) => {
                      const next = [...days];
                      next[idx] = { ...d, isWorking: e.target.checked };
                      updateDays(next);
                    }}
                    className="h-4 w-4 accent-[#CA0013]"
                  />
                  <span>{d.day}</span>
                </label>

                {d.isWorking ? (
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <select
                      aria-label={`${d.day} start time`}
                      value={d.startHm}
                      onChange={(e) => {
                        const next = [...days];
                        next[idx] = { ...d, startHm: e.target.value };
                        updateDays(next);
                      }}
                      className="rounded-lg border border-[#B7C6C2] bg-white px-2.5 py-1.5 font-semibold text-[#171E19]"
                    >
                      {HALF_HOUR_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <span className="text-[#56645C] font-bold">to</span>
                    <select
                      aria-label={`${d.day} end time`}
                      value={d.endHm}
                      onChange={(e) => {
                        const next = [...days];
                        next[idx] = { ...d, endHm: e.target.value };
                        updateDays(next);
                      }}
                      className="rounded-lg border border-[#B7C6C2] bg-white px-2.5 py-1.5 font-semibold text-[#171E19]"
                    >
                      {HALF_HOUR_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-[#56645C]">Rest / Off</span>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </SophisticatedNestedCard>
  );
};

export const SleepTimingSection: React.FC<{
  bedtime: string;
  wakeTime: string;
  onBedtimeChange: (v: string) => void;
  onWakeTimeChange: (v: string) => void;
}> = ({ bedtime, wakeTime, onBedtimeChange, onWakeTimeChange }) => {
  const sleepLabel = ClinicalEvaluator.computeSleepWindowLabel(bedtime, wakeTime);
  return (
    <SophisticatedNestedCard className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[#56645C]">
          Sleep Timing
        </div>
        {sleepLabel ? (
          <span className="text-xs font-extrabold text-[#266F4B] tabular-nums">{sleepLabel}</span>
        ) : null}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-bold text-[#56645C]">Usual Bedtime</span>
          <div className="relative mt-1">
            <input
              type="time"
              value={bedtime}
              onChange={(e) => onBedtimeChange(e.target.value)}
              className="w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
            />
          </div>
        </label>
        <label className="block">
          <span className="text-xs font-bold text-[#56645C]">Usual Wake Time</span>
          <div className="relative mt-1">
            <input
              type="time"
              value={wakeTime}
              onChange={(e) => onWakeTimeChange(e.target.value)}
              className="w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
            />
          </div>
        </label>
      </div>
    </SophisticatedNestedCard>
  );
};

const SMOKING_OPTIONS = [
  "",
  "Non-smoker",
  "Former smoker",
  "Occasional smoker",
  "Daily smoker",
  "Vaping / e-cigarette",
];

const ALCOHOL_OPTIONS = [
  "",
  "No alcohol",
  "Occasional (1–2/month)",
  "Social (1–3/week)",
  "Moderate (4–7/week)",
  "Frequent (8+/week)",
];

const LIFESTYLE_HABIT_OPTIONS = [
  "Sedentary desk job",
  "High daily stress",
  "Shift worker",
  "2+ caffeinated drinks/day",
  "Low water intake (<1.5L/day)",
  "Walks 7,000+ steps/day",
  "Strength trains weekly",
  "Meditates / practices mindfulness",
];

export const LifestyleDropdownSection: React.FC<{
  smokingStatus: string;
  alcoholStatus: string;
  lifestyleHabits: string;
  onSmokingChange: (v: string) => void;
  onAlcoholChange: (v: string) => void;
  onHabitsChange: (v: string) => void;
}> = ({
  smokingStatus,
  alcoholStatus,
  lifestyleHabits,
  onSmokingChange,
  onAlcoholChange,
  onHabitsChange,
}) => {
  const [habitsOpen, setHabitsOpen] = useState(false);
  const selectedHabits = lifestyleHabits
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const toggleHabit = (habit: string) => {
    const next = selectedHabits.includes(habit)
      ? selectedHabits.filter((h) => h !== habit)
      : [...selectedHabits, habit];
    onHabitsChange(next.join(", "));
  };

  return (
    <SophisticatedNestedCard className="space-y-3">
      <div className="text-xs font-bold uppercase tracking-wider text-[#56645C]">
        Lifestyle & Habits
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-bold text-[#56645C]">Smoking / Nicotine</span>
          <select
            value={smokingStatus}
            onChange={(e) => onSmokingChange(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-semibold text-[#171E19]"
          >
            {SMOKING_OPTIONS.map((opt) => (
              <option key={opt || "none"} value={opt}>
                {opt || "Select smoking status"}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-bold text-[#56645C]">Alcohol Intake</span>
          <select
            value={alcoholStatus}
            onChange={(e) => onAlcoholChange(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-semibold text-[#171E19]"
          >
            {ALCOHOL_OPTIONS.map((opt) => (
              <option key={opt || "none"} value={opt}>
                {opt || "Select alcohol intake"}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setHabitsOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-[#B7C6C2] bg-[#EEEBE3]/50 px-3 py-2 text-left text-xs font-bold text-[#171E19]"
        >
          <span>
            Additional Lifestyle Factors ({selectedHabits.length} selected)
          </span>
          {habitsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {selectedHabits.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {selectedHabits.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => toggleHabit(h)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#171E19]/20 bg-[#E6ECEA] px-2.5 py-1 text-xs font-bold text-[#171E19] hover:bg-[#FCE6E8]"
              >
                <span>{h}</span>
                <X className="h-3 w-3" />
              </button>
            ))}
          </div>
        ) : null}

        {habitsOpen ? (
          <div className="mt-2 grid grid-cols-1 gap-1.5 rounded-xl border border-[#B7C6C2]/40 bg-white p-2.5 sm:grid-cols-2">
            {LIFESTYLE_HABIT_OPTIONS.map((habit) => {
              const checked = selectedHabits.includes(habit);
              return (
                <label
                  key={habit}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#171E19] hover:bg-[#EEEBE3]/60 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleHabit(habit)}
                    className="h-4 w-4 accent-[#CA0013]"
                  />
                  <span>{habit}</span>
                </label>
              );
            })}
          </div>
        ) : null}
      </div>
    </SophisticatedNestedCard>
  );
};

export const LogWeightDialog: React.FC<{
  open: boolean;
  latestWeightKg: number | null;
  currentHeightCm: number | null;
  ageYears: number | null;
  onClose: () => void;
  onSave: (params: {
    dateIso: string;
    timeText: string;
    weightKg: number;
    heightCmUpdate: number | null;
    note: string;
  }) => void;
}> = ({ open, latestWeightKg, currentHeightCm, ageYears, onClose, onSave }) => {
  const [unit, setUnit] = useState<"kg" | "lbs">("kg");
  const [weightInput, setWeightInput] = useState(
    latestWeightKg !== null ? String(latestWeightKg) : ""
  );
  const [heightInput, setHeightInput] = useState(
    currentHeightCm !== null ? String(currentHeightCm) : ""
  );
  const [dateIso, setDateIso] = useState(ClinicalEvaluator.todayIso());
  const [timeText, setTimeText] = useState(ClinicalEvaluator.currentTimeHm());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setUnit("kg");
      setWeightInput(latestWeightKg !== null ? String(latestWeightKg) : "");
      setHeightInput(currentHeightCm !== null ? String(currentHeightCm) : "");
      setDateIso(ClinicalEvaluator.todayIso());
      setTimeText(ClinicalEvaluator.currentTimeHm());
      setNote("");
      setError(null);
    }
  }, [open, latestWeightKg, currentHeightCm]);

  if (!open) return null;

  const parsedWeight = Number(weightInput);
  const weightKgPreview =
    !Number.isNaN(parsedWeight) && parsedWeight > 0
      ? unit === "lbs"
        ? Math.round(parsedWeight * 0.45359237 * 10) / 10
        : Math.round(parsedWeight * 10) / 10
      : null;

  const parsedHeight = Number(heightInput);
  const heightCmPreview =
    !Number.isNaN(parsedHeight) && parsedHeight >= 60 && parsedHeight <= 250
      ? parsedHeight
      : currentHeightCm;

  const bmiPreview = ClinicalEvaluator.computeBmi(weightKgPreview, heightCmPreview);
  const ageGroup = ClinicalEvaluator.resolveAgeGroup(ageYears);
  const bmiStatus = ClinicalEvaluator.evaluateBmi(bmiPreview, heightCmPreview, ageGroup);

  const handleSave = () => {
    if (weightKgPreview === null || weightKgPreview < 20 || weightKgPreview > 350) {
      setError("Please enter a valid weight (20–350 kg or equivalent lbs).");
      return;
    }
    const heightUpdate =
      !Number.isNaN(parsedHeight) && parsedHeight >= 60 && parsedHeight <= 250
        ? parsedHeight
        : null;
    onSave({
      dateIso,
      timeText,
      weightKg: weightKgPreview,
      heightCmUpdate: heightUpdate,
      note,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171E19]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-[26px] border border-[#B7C6C2]/40 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FCE6E8] text-[#CA0013]">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-[#171E19]">Log Weight</h3>
              <p className="text-xs text-[#56645C]">Saved locally with instant BMI calculation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close weight dialog"
            className="rounded-lg p-1.5 text-[#56645C] hover:bg-[#EEEBE3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div className="flex items-center gap-2 rounded-full bg-[#EEEBE3] p-1">
            {(["kg", "lbs"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => {
                  if (unit === u) return;
                  if (weightKgPreview !== null) {
                    setWeightInput(
                      u === "lbs"
                        ? String(Math.round((weightKgPreview / 0.45359237) * 10) / 10)
                        : String(weightKgPreview)
                    );
                  }
                  setUnit(u);
                }}
                className={`flex-1 rounded-full py-1.5 text-xs font-extrabold transition-colors ${
                  unit === u ? "bg-[#171E19] text-white" : "text-[#56645C]"
                }`}
              >
                {u.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Weight ({unit})</span>
              <input
                type="number"
                step="0.1"
                value={weightInput}
                onChange={(e) => {
                  setWeightInput(e.target.value);
                  setError(null);
                }}
                placeholder={unit === "kg" ? "72.5" : "159.8"}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Height (cm)</span>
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

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#56645C]">
                <Calendar className="h-3 w-3" /> Date
              </span>
              <input
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-xs font-bold text-[#171E19] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#56645C]">
                <Clock className="h-3 w-3" /> Time
              </span>
              <input
                type="time"
                value={timeText}
                onChange={(e) => setTimeText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-xs font-bold text-[#171E19] tabular-nums"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-[#56645C]">Optional Note</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Morning fasted weigh-in"
              className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm text-[#171E19]"
            />
          </label>

          {bmiPreview !== null ? (
            <div className="rounded-2xl bg-[#EEEBE3]/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#56645C]">
                  Live BMI Preview ({weightKgPreview} kg)
                </span>
                <ClinicalStatusBadge tone={bmiStatus.tone} label={bmiStatus.label} />
              </div>
              <div className="mt-1 text-lg font-extrabold text-[#171E19] tabular-nums">
                BMI {bmiPreview} kg/m²
              </div>
            </div>
          ) : null}

          {error ? <p className="text-xs font-bold text-[#CA0013]">{error}</p> : null}
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <VitalisSecondaryButton onClick={onClose}>Cancel</VitalisSecondaryButton>
          <VitalisPrimaryButton icon={<Plus className="h-4 w-4" />} onClick={handleSave}>
            Save Weight
          </VitalisPrimaryButton>
        </div>
      </div>
    </div>
  );
};
