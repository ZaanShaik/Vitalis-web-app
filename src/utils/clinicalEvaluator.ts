import type {
  AgeGroupInfo,
  ClinicalStatusResult,
  ClinicalTone,
  HealthReminder,
  LabBiomarker,
  Medication,
  UserProfile,
  VitalMeasurement,
} from "../types/vitalis";

export const AGE_GROUPS: Record<AgeGroupInfo["key"], AgeGroupInfo> = {
  TEENAGER: { key: "TEENAGER", label: "Teenager (<18)" },
  ADULT: { key: "ADULT", label: "Adult (18–64)" },
  SENIOR: { key: "SENIOR", label: "Senior (65+)" },
  UNSPECIFIED: { key: "UNSPECIFIED", label: "Age not specified" },
};

export const ClinicalEvaluator = {
  todayIso(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  },

  currentTimeHm(): string {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, "0");
    const m = String(now.getMinutes()).padStart(2, "0");
    return `${h}:${m}`;
  },

  formatReadableDate(iso: string): string {
    if (!iso) return "";
    const parts = iso.split("-");
    if (parts.length !== 3) return iso;
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const dt = new Date(year, month, day);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  },

  resolveAgeGroup(ageYears: number | null | undefined): AgeGroupInfo {
    if (ageYears === null || ageYears === undefined) return AGE_GROUPS.UNSPECIFIED;
    if (ageYears < 18) return AGE_GROUPS.TEENAGER;
    if (ageYears >= 65) return AGE_GROUPS.SENIOR;
    return AGE_GROUPS.ADULT;
  },

  computeAgeFromDob(dobIso: string): number | null {
    if (!dobIso) return null;
    const parts = dobIso.split("-");
    if (parts.length !== 3) return null;
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const dob = new Date(year, month, day);
    if (Number.isNaN(dob.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const mDiff = now.getMonth() - dob.getMonth();
    if (mDiff < 0 || (mDiff === 0 && now.getDate() < dob.getDate())) {
      age -= 1;
    }
    return age >= 0 && age <= 125 ? age : null;
  },

  computeSleepWindowLabel(bedtimeHm: string, wakeTimeHm: string): string | null {
    const bedParts = bedtimeHm.split(":");
    const wakeParts = wakeTimeHm.split(":");
    if (bedParts.length !== 2 || wakeParts.length !== 2) return null;
    const bedH = Number(bedParts[0]);
    const bedM = Number(bedParts[1]);
    const wakeH = Number(wakeParts[0]);
    const wakeM = Number(wakeParts[1]);
    if ([bedH, bedM, wakeH, wakeM].some((n) => Number.isNaN(n))) return null;
    let diff = wakeH * 60 + wakeM - (bedH * 60 + bedM);
    if (diff <= 0) diff += 24 * 60;
    const hours = Math.floor(diff / 60);
    const mins = diff % 60;
    return mins === 0 ? `${hours}h sleep window` : `${hours}h ${mins}m sleep window`;
  },

  buildSleepLifestyleSummary(
    bedtime: string,
    wakeTime: string,
    smoking: string,
    alcohol: string,
    habits: string
  ): string {
    const parts: string[] = [];
    if (bedtime.trim() && wakeTime.trim()) {
      const dur = this.computeSleepWindowLabel(bedtime, wakeTime);
      parts.push(`Sleep ${bedtime}–${wakeTime}${dur ? ` (${dur})` : ""}`);
    } else if (bedtime.trim()) {
      parts.push(`Bedtime ${bedtime}`);
    } else if (wakeTime.trim()) {
      parts.push(`Wake ${wakeTime}`);
    }
    if (smoking.trim()) parts.push(smoking.trim());
    if (alcohol.trim()) parts.push(alcohol.trim());
    if (habits.trim()) parts.push(habits.trim());
    return parts.join(" · ");
  },

  evaluateBloodPressure(
    systolic: number | null,
    diastolic: number | null,
    ageGroup: AgeGroupInfo
  ): ClinicalStatusResult {
    if (systolic === null || diastolic === null) {
      return {
        tone: "INFO",
        label: "Not recorded",
        detail: "Log a seated reading to track trends over time.",
      };
    }
    if (ageGroup.key === "TEENAGER") {
      return {
        tone: "INFO",
        label: "Paediatric context",
        detail: "Teen blood pressure depends on age, sex, and height percentiles—confirm personal targets with a clinician.",
      };
    }
    if (systolic >= 180 || diastolic >= 120) {
      return {
        tone: "ALERT",
        label: "Very high",
        detail: "180/120 mmHg or above warrants prompt medical review.",
      };
    }
    if (systolic >= 140 || diastolic >= 90) {
      return {
        tone: "ALERT",
        label: "Elevated",
        detail: "Above general adult clinic threshold (140/90 mmHg).",
      };
    }
    if (systolic >= 135 || diastolic >= 85) {
      return {
        tone: "WATCH",
        label: "Borderline",
        detail: "Near general home target (<135/85 mmHg).",
      };
    }
    if (systolic < 90 || diastolic < 60) {
      return {
        tone: "WATCH",
        label: "Low",
        detail: "Below 90/60 mmHg — mention to a clinician if feeling dizzy.",
      };
    }
    return {
      tone: "OK",
      label: "Within general range",
      detail: "Within standard adult home reference (<135/85 mmHg).",
    };
  },

  evaluateGlucose(
    glucoseMmol: number | null,
    context: string,
    ageGroup: AgeGroupInfo
  ): ClinicalStatusResult {
    if (glucoseMmol === null) {
      return {
        tone: "INFO",
        label: "Not recorded",
        detail: "Log fasting or post-meal values to monitor trends.",
      };
    }
    if (glucoseMmol < 3.0) {
      return {
        tone: "ALERT",
        label: "Critically low",
        detail: "Below 3.0 mmol/L — treat low blood sugar per medical plan or seek urgent help.",
      };
    }
    if (glucoseMmol < 4.0) {
      return {
        tone: "ALERT",
        label: "Low",
        detail: "Below 4.0 mmol/L general threshold.",
      };
    }
    if (ageGroup.key === "TEENAGER") {
      return {
        tone: "INFO",
        label: `Logged (${this.formatGlucoseContext(context)})`,
        detail: "Discuss personal target glucose ranges with a paediatric clinician.",
      };
    }
    if (context === "fasting") {
      if (glucoseMmol <= 5.5) {
        return {
          tone: "OK",
          label: "Within general range",
          detail: "General adult fasting reference (4.0–5.5 mmol/L).",
        };
      }
      if (glucoseMmol <= 6.9) {
        return {
          tone: "WATCH",
          label: "Borderline fasting",
          detail: "Above typical fasting range (5.6–6.9 mmol/L) — review with clinician.",
        };
      }
      return {
        tone: "ALERT",
        label: "High fasting",
        detail: "At or above 7.0 mmol/L fasting threshold.",
      };
    }
    if (glucoseMmol <= 7.8) {
      return {
        tone: "OK",
        label: "Within general range",
        detail: "Within typical 2-hour post-meal reference (<7.8 mmol/L).",
      };
    }
    if (glucoseMmol <= 11.0) {
      return {
        tone: "WATCH",
        label: "Elevated post-meal",
        detail: "7.9–11.0 mmol/L — monitor and discuss if repeated.",
      };
    }
    return {
      tone: "ALERT",
      label: "High",
      detail: "Above 11.0 mmol/L — consult your clinician.",
    };
  },

  computeBmi(weightKg: number | null | undefined, heightCm: number | null | undefined): number | null {
    if (!weightKg || !heightCm || heightCm <= 0 || weightKg <= 0) return null;
    const meters = heightCm / 100;
    const raw = weightKg / (meters * meters);
    return Math.round(raw * 10) / 10;
  },

  evaluateBmi(
    bmi: number | null,
    heightCm: number | null | undefined,
    ageGroup: AgeGroupInfo
  ): ClinicalStatusResult {
    if (bmi === null) {
      return {
        tone: "INFO",
        label: "Needs height & weight",
        detail: "Add height in your profile and log a weight measurement.",
      };
    }
    if (ageGroup.key === "TEENAGER") {
      return {
        tone: "INFO",
        label: "Growth-chart context",
        detail: "For teenagers under 18, BMI is interpreted via age- and sex-specific growth percentiles rather than adult cut-offs.",
      };
    }
    let healthyRangeNote = "";
    if (heightCm && heightCm > 0) {
      const m = heightCm / 100;
      const minW = Math.round(18.5 * m * m * 10) / 10;
      const maxW = Math.round(24.9 * m * m * 10) / 10;
      healthyRangeNote = ` · General adult 18.5–24.9 band: ${minW}–${maxW} kg`;
    }
    const seniorCaution =
      ageGroup.key === "SENIOR"
        ? " (Note: slightly higher BMI bands can be acceptable in older adults—confirm with your clinician.)"
        : "";

    if (bmi < 18.5) {
      return {
        tone: "ALERT",
        label: "Underweight band",
        detail: `Below 18.5 kg/m²${healthyRangeNote}${seniorCaution}`,
      };
    }
    if (bmi < 25.0) {
      return {
        tone: "OK",
        label: "General healthy band",
        detail: `18.5–24.9 kg/m²${healthyRangeNote}${seniorCaution}`,
      };
    }
    if (bmi < 30.0) {
      return {
        tone: "WATCH",
        label: "Above 25 band",
        detail: `25.0–29.9 kg/m²${healthyRangeNote}${seniorCaution}`,
      };
    }
    return {
      tone: "ALERT",
      label: "30+ band",
      detail: `30.0+ kg/m²${healthyRangeNote}${seniorCaution}`,
    };
  },

  formatGlucoseContext(ctx: string): string {
    if (ctx === "post_meal") return "2h post-meal";
    if (ctx === "random") return "Random";
    return "Fasting";
  },

  toneForLabFlag(flag: string): ClinicalTone {
    const upper = flag.toUpperCase();
    if (upper === "NORMAL") return "OK";
    if (upper === "HIGH" || upper === "LOW" || upper === "ABNORMAL") return "ALERT";
    return "WATCH";
  },

  buildConsultationBriefText(params: {
    profile: UserProfile | null;
    vitals: VitalMeasurement[];
    biomarkers: LabBiomarker[];
    medications: Medication[];
    reminders: HealthReminder[];
    concern: string;
    visitGoal: string;
  }): string {
    const { profile, vitals, biomarkers, medications, reminders, concern, visitGoal } = params;
    const lines: string[] = [
      "PERSONAL HEALTH CONSULTATION BRIEF",
      `Prepared: ${this.formatReadableDate(this.todayIso())}`,
    ];
    if (profile?.isDemoProfile) {
      lines.push("[NOTE: Generated from Sample Demonstration Data]");
    }
    lines.push("", "1. PATIENT CONTEXT");
    if (!profile) {
      lines.push("- Profile not yet completed");
    } else {
      lines.push(`- Name: ${profile.displayName.trim() || "Not specified"}`);
      lines.push(
        `- Age / Sex: ${profile.ageYears !== null ? `${profile.ageYears} yrs` : "Not specified"} · ${profile.sexAtBirth.trim() || "Not specified"}`
      );
      lines.push(`- Region: ${profile.countryRegion.trim() || "Not specified"}`);
      lines.push(`- Known conditions: ${profile.existingConditions.trim() || "None recorded"}`);
      lines.push(`- Allergies / intolerances: ${profile.allergiesAndIntolerances.trim() || "None recorded"}`);
      if (profile.workSchedule.trim()) {
        lines.push(`- Work / daily schedule: ${profile.workSchedule}`);
      }
      const lifestyleSummary =
        this.buildSleepLifestyleSummary(
          profile.sleepBedtime,
          profile.sleepWakeTime,
          profile.smokingStatus,
          profile.alcoholStatus,
          profile.lifestyleHabits
        ) || profile.sleepAndLifestyle;
      if (lifestyleSummary.trim()) {
        lines.push(`- Sleep & lifestyle: ${lifestyleSummary}`);
      }
    }

    lines.push("", "2. REASON FOR CONSULTATION");
    lines.push(`- Main concern: ${concern.trim() || "Not specified"}`);
    lines.push(`- Goal for visit: ${visitGoal.trim() || "Not specified"}`);

    lines.push("", "3. RECENT VERIFIED VITALS");
    const latestBp = vitals.find((v) => v.systolicBp !== null && v.diastolicBp !== null);
    const latestGlu = vitals.find((v) => v.glucoseMmol !== null);
    const latestWt = vitals.find((v) => v.weightKg !== null);
    lines.push(
      `- Latest BP: ${latestBp ? `${latestBp.systolicBp}/${latestBp.diastolicBp} mmHg (${this.formatReadableDate(latestBp.dateIso)})` : "Not recorded"}`
    );
    lines.push(
      `- Latest Glucose: ${latestGlu ? `${latestGlu.glucoseMmol} mmol/L (${this.formatGlucoseContext(latestGlu.glucoseContext)}, ${this.formatReadableDate(latestGlu.dateIso)})` : "Not recorded"}`
    );
    const bmi = this.computeBmi(latestWt?.weightKg, profile?.heightCm);
    lines.push(
      `- Latest Weight / BMI: ${latestWt ? `${latestWt.weightKg} kg (${this.formatReadableDate(latestWt.dateIso)})${bmi !== null ? ` · BMI ${bmi} kg/m²` : ""}` : "Not recorded"}`
    );

    lines.push("", `4. VERIFIED LABORATORY HIGHLIGHTS (${biomarkers.length} biomarkers)`);
    if (biomarkers.length === 0) {
      lines.push("- No verified laboratory results on record");
    } else {
      biomarkers.slice(0, 15).forEach((b) => {
        const ref = b.referenceRangeText.trim() ? ` [Lab ref: ${b.referenceRangeText}]` : "";
        lines.push(`- ${b.testName}: ${b.valueText} ${b.unit} (${b.labFlag})${ref} — ${this.formatReadableDate(b.recordedDateIso)}`);
      });
    }

    lines.push("", "5. ACTIVE PRESCRIBED MEDICATIONS");
    const activeMeds = medications.filter((m) => m.isActive);
    if (activeMeds.length === 0) {
      lines.push("- None recorded");
    } else {
      activeMeds.forEach((m) => {
        const purpose = m.purpose.trim() ? ` — ${m.purpose}` : "";
        lines.push(`- ${m.name} (${m.dosage}), ${m.frequency} (${m.timingLabel})${purpose}`);
      });
    }

    lines.push("", "6. UPCOMING CHECKUPS & HEALTH REMINDERS");
    const openReminders = reminders.filter((r) => !r.isCompleted);
    if (openReminders.length === 0) {
      lines.push("- No pending reminders");
    } else {
      openReminders.slice(0, 8).forEach((r) => {
        lines.push(`- [${r.category}] ${r.title} (Due ${this.formatReadableDate(r.dueDateIso)})`);
      });
    }

    lines.push(
      "",
      "Disclaimer: Summary of user-recorded and user-verified records for educational preparation; does not replace professional clinical assessment."
    );
    return lines.join("\n");
  },

  buildVerifiedContextBlock(params: {
    profile: UserProfile | null;
    vitals: VitalMeasurement[];
    biomarkers: LabBiomarker[];
    medications: Medication[];
  }): string {
    const { profile, vitals, biomarkers, medications } = params;
    const lines: string[] = [];
    if (!profile) {
      lines.push("Profile: Not filled in yet (age, sex, region, conditions, allergies are MISSING).");
    } else {
      lines.push(`Profile (isDemo=${profile.isDemoProfile}):`);
      lines.push(
        `- Age: ${profile.ageYears ?? "MISSING"} | Sex: ${profile.sexAtBirth || "MISSING"} | Region: ${profile.countryRegion || "MISSING"}`
      );
      lines.push(`- Height cm: ${profile.heightCm ?? "MISSING"}`);
      lines.push(`- Conditions: ${profile.existingConditions || "None reported"}`);
      lines.push(`- Allergies: ${profile.allergiesAndIntolerances || "None reported"}`);
      lines.push(`- Physical limitations/injuries: ${profile.injuriesAndLimitations || "None reported"}`);
      lines.push(
        `- Dietary preference: ${profile.dietaryPreference || "Not specified"} | Goals: ${profile.fitnessGoals || "Not specified"}`
      );
      lines.push(`- Work schedule: ${profile.workSchedule || "Not specified"}`);
      const sleepStr = [profile.sleepBedtime, profile.sleepWakeTime].filter(Boolean).join(" to ") || "Not specified";
      lines.push(`- Sleep schedule: ${sleepStr}`);
      const lifestyleParts =
        [profile.smokingStatus, profile.alcoholStatus, profile.lifestyleHabits].filter(Boolean).join(" | ") ||
        profile.sleepAndLifestyle ||
        "Not specified";
      lines.push(`- Lifestyle habits: ${lifestyleParts}`);
      lines.push(`- Exercise routine: ${profile.exerciseSchedule || "Not specified"}`);
    }

    lines.push(`\nRecent Vitals (${vitals.length} total):`);
    if (vitals.length === 0) {
      lines.push("- No vitals recorded.");
    } else {
      vitals.slice(0, 6).forEach((v) => {
        const parts: string[] = [];
        if (v.systolicBp !== null && v.diastolicBp !== null) parts.push(`BP ${v.systolicBp}/${v.diastolicBp} mmHg`);
        if (v.glucoseMmol !== null) parts.push(`Glucose ${v.glucoseMmol} mmol/L (${v.glucoseContext})`);
        if (v.weightKg !== null) parts.push(`Weight ${v.weightKg} kg`);
        if (v.note.trim()) parts.push(`Note: ${v.note}`);
        lines.push(`- ${v.dateIso}: ${parts.join(", ")}`);
      });
    }

    if (biomarkers.length > 0) {
      lines.push(`\nVerified Lab Biomarkers (${biomarkers.length} total):`);
      biomarkers.slice(0, 16).forEach((b) => {
        lines.push(
          `- ${b.recordedDateIso} | ${b.testName}: ${b.valueText} ${b.unit} (Lab ref: ${b.referenceRangeText || "Not stated"}, Flag: ${b.labFlag})`
        );
      });
    } else {
      lines.push("\nVerified Lab Biomarkers: None saved.");
    }

    const activeMeds = medications.filter((m) => m.isActive);
    if (activeMeds.length > 0) {
      lines.push(`\nActive Medications (${activeMeds.length}):`);
      activeMeds.forEach((m) => {
        lines.push(
          `- ${m.name} ${m.dosage} (${m.frequency}, ${m.timingLabel})${m.purpose ? ` for ${m.purpose}` : ""}`
        );
      });
    }
    return lines.join("\n");
  },
};
