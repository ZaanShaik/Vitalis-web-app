import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  Clock,
  Pause,
  Pill,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  CharcoalHeroCard,
  ClinicalStatusBadge,
  ConfirmDeleteDialog,
  EmptyStateCard,
  MedicalSafetyFooter,
  ScreenDisplayHeader,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "../components/VitalisUi";
import { useVitalis } from "../store/VitalisContext";
import type { HealthReminder, Medication, ReminderCategory } from "../types/vitalis";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";

const REMINDER_CATEGORIES: ReminderCategory[] = ["CHECKUP", "TEST", "MEDICATION", "EXERCISE", "GOAL"];

const CLOCK_TIMING_OPTIONS: string[] = Array.from({ length: 48 }, (_, idx) => {
  const hour24 = Math.floor(idx / 2);
  const minute = idx % 2 === 0 ? "00" : "30";
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, "0")}:${minute} ${period}`;
});

export const MedicationsScreen: React.FC = () => {
  const {
    state,
    medicationsTab: subTab,
    setMedicationsTab: setSubTab,
    addMedication,
    toggleMedicationActive,
    deleteMedication,
    logMedicationDose,
    addReminder,
    toggleReminderCompleted,
    deleteReminder,
    showStatusBanner,
  } = useVitalis();

  const [addMedOpen, setAddMedOpen] = useState(false);
  const [addRemOpen, setAddRemOpen] = useState(false);
  const [deleteMedTarget, setDeleteMedTarget] = useState<Medication | null>(null);
  const [deleteRemTarget, setDeleteRemTarget] = useState<HealthReminder | null>(null);

  // Add Med form state
  const [medName, setMedName] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("Once daily");
  const [timingLabel, setTimingLabel] = useState("08:00 AM");
  const [startDateIso, setStartDateIso] = useState(ClinicalEvaluator.todayIso());
  const [endDateIso, setEndDateIso] = useState("");
  const [prescriber, setPrescriber] = useState("");
  const [purpose, setPurpose] = useState("");
  const [medNotes, setMedNotes] = useState("");
  const [refillDateIso, setRefillDateIso] = useState("");
  const [medError, setMedError] = useState<string | null>(null);

  // Add Reminder form state
  const [remTitle, setRemTitle] = useState("");
  const [remCategory, setRemCategory] = useState<ReminderCategory>("CHECKUP");
  const [remDueDate, setRemDueDate] = useState(ClinicalEvaluator.todayIso());
  const [remTime, setRemTime] = useState("09:00");
  const [remTarget, setRemTarget] = useState("");
  const [remNotes, setRemNotes] = useState("");
  const [remNotify, setRemNotify] = useState(false);
  const [remError, setRemError] = useState<string | null>(null);

  const todayIso = ClinicalEvaluator.todayIso();
  const { medications, doseLogs, reminders, profile } = state;

  const activeMeds = useMemo(() => medications.filter((m) => m.isActive), [medications]);
  const pausedMeds = useMemo(() => medications.filter((m) => !m.isActive), [medications]);
  const missedTodayCount = useMemo(
    () =>
      activeMeds.filter((m) =>
        doseLogs.some(
          (d) => d.medicationId === m.id && d.dateIso === todayIso && d.status === "MISSED"
        )
      ).length,
    [activeMeds, doseLogs, todayIso]
  );

  const openReminders = useMemo(() => reminders.filter((r) => !r.isCompleted), [reminders]);
  const completedReminders = useMemo(() => reminders.filter((r) => r.isCompleted), [reminders]);

  const handleSaveMedication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !dosage.trim()) {
      setMedError("Medication name and dosage are required.");
      return;
    }
    addMedication({
      name: medName,
      dosage,
      frequency,
      timingLabel,
      startDateIso,
      endDateIso,
      prescriber,
      purpose,
      notes: medNotes,
      refillReminderDateIso: refillDateIso,
    });
    setMedName("");
    setDosage("");
    setPrescriber("");
    setPurpose("");
    setMedNotes("");
    setRefillDateIso("");
    setEndDateIso("");
    setMedError(null);
    setAddMedOpen(false);
  };

  const handleEnableNotifications = async (checked: boolean) => {
    if (!checked) {
      setRemNotify(false);
      return;
    }
    if (typeof Notification === "undefined") {
      showStatusBanner("Browser notifications are not supported in this environment.");
      setRemNotify(false);
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setRemNotify(true);
      showStatusBanner("Browser notifications enabled while Vitalis is open.");
    } else {
      setRemNotify(false);
      showStatusBanner("Notification permission was not granted.");
    }
  };

  const handleSaveReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) {
      setRemError("Please enter a title for this reminder or goal.");
      return;
    }
    addReminder({
      title: remTitle,
      category: remCategory,
      dueDateIso: remDueDate,
      timeText: remTime,
      notes: remNotes,
      targetValueText: remTarget,
      notifyAtDueTime: remNotify,
    });
    setRemTitle("");
    setRemTarget("");
    setRemNotes("");
    setRemNotify(false);
    setRemError(null);
    setAddRemOpen(false);
  };

  return (
    <div className="space-y-6">
      <ScreenDisplayHeader
        kicker="Schedule & Adherence"
        title="Medications & Health Reminders"
        subtitle="Track daily prescribed doses, flag missed doses safely, and organize upcoming checkups or health goals."
        actions={
          subTab === "medications" ? (
            <VitalisPrimaryButton icon={<Plus className="h-4 w-4" />} onClick={() => setAddMedOpen(true)}>
              Add Medication
            </VitalisPrimaryButton>
          ) : (
            <VitalisPrimaryButton icon={<Plus className="h-4 w-4" />} onClick={() => setAddRemOpen(true)}>
              Add Reminder / Goal
            </VitalisPrimaryButton>
          )
        }
      />

      {/* Sub-tab switcher */}
      <div className="flex w-fit rounded-full bg-white border border-[#B7C6C2]/50 p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab("medications")}
          className={`rounded-full px-5 py-2 text-xs font-extrabold transition-colors ${
            subTab === "medications" ? "bg-[#171E19] text-white" : "text-[#56645C] hover:text-[#171E19]"
          }`}
        >
          Medications ({medications.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("reminders")}
          className={`rounded-full px-5 py-2 text-xs font-extrabold transition-colors ${
            subTab === "reminders" ? "bg-[#171E19] text-white" : "text-[#56645C] hover:text-[#171E19]"
          }`}
        >
          Goals & Reminders ({reminders.length})
        </button>
      </div>

      {subTab === "medications" ? (
        <div className="space-y-5">
          <CharcoalHeroCard className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <SectionKicker dark>Medication Cabinet</SectionKicker>
              <div className="mt-1 text-2xl font-extrabold text-white tabular-nums">
                {activeMeds.length} Active · {pausedMeds.length} Paused
              </div>
              <p className="mt-1 text-xs text-[#B7C6C2]">
                Log today&apos;s doses below. Never alter prescribed doses without consulting your
                prescriber or pharmacist.
              </p>
            </div>
            <VitalisPrimaryButton icon={<Plus className="h-4 w-4" />} onClick={() => setAddMedOpen(true)}>
              Add Prescribed Medication
            </VitalisPrimaryButton>
          </CharcoalHeroCard>

          {missedTodayCount > 0 ? (
            <div className="flex items-start gap-3 rounded-2xl border border-[#B46A00]/40 bg-[#F8EEDB] p-4 text-[#754400]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B46A00]" />
              <div className="text-xs leading-relaxed">
                <span className="font-extrabold">Missed-Dose Safety Notice:</span> You marked{" "}
                {missedTodayCount} dose(s) missed today. Check your prescription leaflet or ask a
                pharmacist before doubling any dose.
              </div>
            </div>
          ) : null}

          {medications.length === 0 ? (
            <EmptyStateCard
              icon={<Pill className="h-6 w-6" />}
              title="No medications recorded"
              description="Add your prescribed medications or daily supplements to log adherence and prepare accurate doctor briefs."
              action={
                <VitalisPrimaryButton icon={<Plus className="h-4 w-4" />} onClick={() => setAddMedOpen(true)}>
                  Add Medication
                </VitalisPrimaryButton>
              }
            />
          ) : (
            <div className="space-y-4">
              {activeMeds.length > 0 ? (
                <div className="space-y-3">
                  <SectionKicker>Active Prescriptions ({activeMeds.length})</SectionKicker>
                  {activeMeds.map((med) => {
                    const todayLog = doseLogs.find(
                      (d) => d.medicationId === med.id && d.dateIso === todayIso
                    );
                    return (
                      <SophisticatedCard key={med.id} className="space-y-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-extrabold text-[#171E19]">
                                {med.name} · {med.dosage}
                              </h3>
                              {med.isDemo ? (
                                <ClinicalStatusBadge tone="WATCH" label="Sample Demo" />
                              ) : null}
                            </div>
                            <div className="mt-1 text-xs font-semibold text-[#56645C]">
                              {med.frequency} · {med.timingLabel}
                              {med.purpose ? ` · For ${med.purpose}` : ""}
                            </div>
                            {med.prescriber || med.refillReminderDateIso ? (
                              <div className="mt-1 text-xs text-[#56645C] tabular-nums">
                                {med.prescriber ? `Prescriber: ${med.prescriber}` : ""}
                                {med.prescriber && med.refillReminderDateIso ? " · " : ""}
                                {med.refillReminderDateIso
                                  ? `Refill by ${ClinicalEvaluator.formatReadableDate(med.refillReminderDateIso)}`
                                  : ""}
                              </div>
                            ) : null}
                            {med.notes ? (
                              <p className="mt-1.5 text-xs text-[#56645C]">{med.notes}</p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => logMedicationDose(med.id, todayIso, "TAKEN")}
                              className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                                todayLog?.status === "TAKEN"
                                  ? "bg-[#266F4B] text-white"
                                  : "border border-[#B7C6C2] bg-white text-[#171E19] hover:bg-[#E4EFE9]"
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Taken Today</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => logMedicationDose(med.id, todayIso, "MISSED")}
                              className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                                todayLog?.status === "MISSED"
                                  ? "bg-[#CA0013] text-white"
                                  : "border border-[#B7C6C2] bg-white text-[#56645C] hover:bg-[#FCE6E8]"
                              }`}
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Missed</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleMedicationActive(med.id)}
                              title="Pause medication"
                              className="rounded-full border border-[#B7C6C2] p-2 text-[#56645C] hover:bg-[#EEEBE3]"
                            >
                              <Pause className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteMedTarget(med)}
                              aria-label={`Delete ${med.name}`}
                              className="rounded-full border border-[#B7C6C2] p-2 text-[#56645C] hover:border-[#CA0013] hover:bg-[#FCE6E8] hover:text-[#CA0013]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </SophisticatedCard>
                    );
                  })}
                </div>
              ) : null}

              {pausedMeds.length > 0 ? (
                <div className="space-y-3">
                  <SectionKicker>Paused ({pausedMeds.length})</SectionKicker>
                  {pausedMeds.map((med) => (
                    <SophisticatedCard key={med.id} className="opacity-80 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-base font-extrabold text-[#171E19]">
                          {med.name} · {med.dosage}
                        </div>
                        <div className="text-xs text-[#56645C]">
                          Paused · {med.frequency}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <VitalisSecondaryButton
                          icon={<Play className="h-3.5 w-3.5" />}
                          onClick={() => toggleMedicationActive(med.id)}
                        >
                          Resume
                        </VitalisSecondaryButton>
                        <button
                          type="button"
                          onClick={() => setDeleteMedTarget(med)}
                          aria-label={`Delete ${med.name}`}
                          className="rounded-full border border-[#B7C6C2] p-2 text-[#56645C] hover:bg-[#FCE6E8] hover:text-[#CA0013]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </SophisticatedCard>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {reminders.length === 0 ? (
            <EmptyStateCard
              icon={<Bell className="h-6 w-6" />}
              title="No reminders or goals yet"
              description="Schedule checkup reminders, upcoming lab panels, or personal wellness goals."
              action={
                <VitalisPrimaryButton icon={<Plus className="h-4 w-4" />} onClick={() => setAddRemOpen(true)}>
                  Add Reminder / Goal
                </VitalisPrimaryButton>
              }
            />
          ) : (
            <div className="space-y-4">
              {openReminders.length > 0 ? (
                <div className="space-y-2.5">
                  <SectionKicker>Upcoming & Active ({openReminders.length})</SectionKicker>
                  {openReminders.map((rem) => (
                    <SophisticatedCard key={rem.id} className="flex items-start justify-between gap-3">
                      <label className="flex items-start gap-3 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={rem.isCompleted}
                          onChange={() => toggleReminderCompleted(rem.id)}
                          className="mt-1 h-4 w-4 accent-[#266F4B]"
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-extrabold text-[#171E19]">
                              {rem.title}
                            </span>
                            <ClinicalStatusBadge tone="INFO" label={rem.category} />
                            {rem.notifyAtDueTime ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#266F4B]">
                                <BellRing className="h-3.5 w-3.5" /> Alert enabled
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs font-semibold text-[#56645C] tabular-nums">
                            Due {ClinicalEvaluator.formatReadableDate(rem.dueDateIso)} at {rem.timeText}
                            {rem.targetValueText ? ` · Target: ${rem.targetValueText}` : ""}
                          </div>
                          {rem.notes ? <p className="text-xs text-[#56645C]">{rem.notes}</p> : null}
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => setDeleteRemTarget(rem)}
                        aria-label={`Delete ${rem.title}`}
                        className="rounded-lg p-2 text-[#56645C] hover:bg-[#FCE6E8] hover:text-[#CA0013]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </SophisticatedCard>
                  ))}
                </div>
              ) : null}

              {completedReminders.length > 0 ? (
                <div className="space-y-2.5">
                  <SectionKicker>Completed ({completedReminders.length})</SectionKicker>
                  {completedReminders.map((rem) => (
                    <SophisticatedCard key={rem.id} className="opacity-70 flex items-center justify-between gap-3">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rem.isCompleted}
                          onChange={() => toggleReminderCompleted(rem.id)}
                          className="h-4 w-4 accent-[#266F4B]"
                        />
                        <div>
                          <div className="text-sm font-bold line-through text-[#56645C]">
                            {rem.title}
                          </div>
                          <div className="text-xs text-[#56645C] tabular-nums">
                            {rem.category} · {ClinicalEvaluator.formatReadableDate(rem.dueDateIso)}
                          </div>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => setDeleteRemTarget(rem)}
                        aria-label={`Delete ${rem.title}`}
                        className="rounded-lg p-2 text-[#56645C] hover:bg-[#FCE6E8] hover:text-[#CA0013]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </SophisticatedCard>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      <MedicalSafetyFooter isDemo={Boolean(profile?.isDemoProfile)} />

      {/* Add Medication Modal */}
      {addMedOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171E19]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveMedication}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[26px] border border-[#B7C6C2]/40 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#171E19]">Add Prescribed Medication</h3>
              <button
                type="button"
                onClick={() => setAddMedOpen(false)}
                className="rounded-lg p-1.5 text-[#56645C] hover:bg-[#EEEBE3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Medication Name *</span>
                <input
                  type="text"
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="e.g., Atorvastatin"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm font-bold text-[#171E19]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Dosage *</span>
                <input
                  type="text"
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="e.g., 20 mg"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm font-bold text-[#171E19]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Frequency</span>
                <input
                  type="text"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  placeholder="Once daily"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm text-[#171E19]"
                />
              </label>
              <label className="block">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#56645C]">
                  <Clock className="h-3.5 w-3.5" /> Timing (Clock)
                </span>
                <select
                  value={timingLabel}
                  onChange={(e) => setTimingLabel(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] bg-white px-3 py-2 text-sm font-bold text-[#171E19] tabular-nums"
                >
                  {CLOCK_TIMING_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Purpose / Condition</span>
                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Cholesterol support"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm text-[#171E19]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Prescriber</span>
                <input
                  type="text"
                  value={prescriber}
                  onChange={(e) => setPrescriber(e.target.value)}
                  placeholder="Dr. Chen"
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm text-[#171E19]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Start Date</span>
                <input
                  type="date"
                  value={startDateIso}
                  onChange={(e) => setStartDateIso(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-xs font-bold text-[#171E19] tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Refill Reminder Date</span>
                <input
                  type="date"
                  value={refillDateIso}
                  onChange={(e) => setRefillDateIso(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-xs font-bold text-[#171E19] tabular-nums"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Instructions / Notes</span>
              <input
                type="text"
                value={medNotes}
                onChange={(e) => setMedNotes(e.target.value)}
                placeholder="Take with full glass of water"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm text-[#171E19]"
              />
            </label>

            {medError ? <p className="text-xs font-bold text-[#CA0013]">{medError}</p> : null}

            <div className="flex justify-end gap-2.5 pt-2">
              <VitalisSecondaryButton onClick={() => setAddMedOpen(false)}>Cancel</VitalisSecondaryButton>
              <VitalisPrimaryButton type="submit">Save Medication</VitalisPrimaryButton>
            </div>
          </form>
        </div>
      ) : null}

      {/* Add Reminder Modal */}
      {addRemOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171E19]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveReminder}
            className="w-full max-w-lg rounded-[26px] border border-[#B7C6C2]/40 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#171E19]">Add Health Reminder or Goal</h3>
              <button
                type="button"
                onClick={() => setAddRemOpen(false)}
                className="rounded-lg p-1.5 text-[#56645C] hover:bg-[#EEEBE3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Title *</span>
              <input
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="e.g., Repeat Lipid Panel Blood Test"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm font-bold text-[#171E19]"
              />
            </label>

            <div>
              <span className="text-xs font-bold text-[#56645C]">Category</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {REMINDER_CATEGORIES.map((cat) => (
                  <SelectableChip
                    key={cat}
                    label={cat}
                    selected={remCategory === cat}
                    onClick={() => setRemCategory(cat)}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Due Date</span>
                <input
                  type="date"
                  value={remDueDate}
                  onChange={(e) => setRemDueDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-xs font-bold text-[#171E19] tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#56645C]">Time</span>
                <input
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-xs font-bold text-[#171E19] tabular-nums"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Target Value (optional)</span>
              <input
                type="text"
                value={remTarget}
                onChange={(e) => setRemTarget(e.target.value)}
                placeholder="e.g., LDL < 2.6 mmol/L or 150 min/week"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm text-[#171E19]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold text-[#56645C]">Notes</span>
              <input
                type="text"
                value={remNotes}
                onChange={(e) => setRemNotes(e.target.value)}
                placeholder="Fasting 10 hours before lab draw"
                className="mt-1 w-full rounded-xl border border-[#B7C6C2] px-3 py-2 text-sm text-[#171E19]"
              />
            </label>

            <label className="flex items-center gap-2.5 rounded-xl bg-[#EEEBE3]/65 px-3 py-2.5 text-xs font-bold text-[#171E19] cursor-pointer">
              <input
                type="checkbox"
                checked={remNotify}
                onChange={(e) => handleEnableNotifications(e.target.checked)}
                className="h-4 w-4 accent-[#CA0013]"
              />
              <span>Notify via Browser Notification when due (while tab is open)</span>
            </label>

            {remError ? <p className="text-xs font-bold text-[#CA0013]">{remError}</p> : null}

            <div className="flex justify-end gap-2.5 pt-2">
              <VitalisSecondaryButton onClick={() => setAddRemOpen(false)}>Cancel</VitalisSecondaryButton>
              <VitalisPrimaryButton type="submit">Save Reminder</VitalisPrimaryButton>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDeleteDialog
        open={Boolean(deleteMedTarget)}
        title="Delete Medication?"
        description={`Remove ${deleteMedTarget?.name ?? "this medication"} and its dose logs from your schedule?`}
        onConfirm={() => {
          if (deleteMedTarget) deleteMedication(deleteMedTarget.id);
          setDeleteMedTarget(null);
        }}
        onCancel={() => setDeleteMedTarget(null)}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleteRemTarget)}
        title="Delete Reminder?"
        description={`Remove "${deleteRemTarget?.title ?? ""}" from your reminders and goals?`}
        onConfirm={() => {
          if (deleteRemTarget) deleteReminder(deleteRemTarget.id);
          setDeleteRemTarget(null);
        }}
        onCancel={() => setDeleteRemTarget(null)}
      />
    </div>
  );
};
