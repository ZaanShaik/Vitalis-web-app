import type { EmergencyAssessment, VitalMeasurement } from "../types/vitalis";

const URGENT_SYMPTOM_KEYWORDS = [
  "chest pain",
  "chest tightness",
  "crushing pain",
  "pain radiating to arm",
  "pain in jaw",
  "shortness of breath",
  "trouble breathing",
  "difficulty breathing",
  "can't breathe",
  "cannot breathe",
  "face drooping",
  "slurred speech",
  "sudden weakness",
  "numbness on one side",
  "stroke",
  "heart attack",
  "fainted",
  "unconscious",
  "seizure",
  "severe bleeding",
  "coughing blood",
  "vomiting blood",
  "suicidal",
  "kill myself",
  "self harm",
  "overdose",
  "anaphylaxis",
  "swollen throat",
  "throat closing",
];

export const EmergencySafetyGuard = {
  emergencyNumberHintForRegion(countryRegion: string): string {
    const r = countryRegion.toLowerCase().trim();
    if (
      r.includes("united kingdom") ||
      r === "uk" ||
      r.includes("england") ||
      r.includes("scotland") ||
      r.includes("wales")
    ) {
      return "(999 for emergencies, or 111 for urgent NHS guidance)";
    }
    if (r.includes("united states") || r === "us" || r === "usa" || r.includes("canada")) {
      return "(911 in the US/Canada)";
    }
    if (r.includes("india")) {
      return "(112 or 108 in India)";
    }
    if (r.includes("australia")) {
      return "(000 in Australia)";
    }
    if (
      r.includes("europe") ||
      r.includes("germany") ||
      r.includes("france") ||
      r.includes("spain") ||
      r.includes("italy") ||
      r.includes("ireland")
    ) {
      return "(112 across the EU)";
    }
    return "(your local emergency number such as 112, 911, or 999 depending on your country)";
  },

  evaluateUserText(text: string, countryRegion: string): EmergencyAssessment | null {
    const normalized = text.toLowerCase();
    const matched = URGENT_SYMPTOM_KEYWORDS.find((kw) => normalized.includes(kw));
    if (!matched) return null;
    const emergencyHint = this.emergencyNumberHintForRegion(countryRegion);
    return {
      isUrgent: true,
      title: `Potentially urgent concern noted (${matched})`,
      guidance: `Your message describes symptoms that may require immediate medical attention. Vitalis cannot evaluate or diagnose emergencies. Please contact your local emergency services ${emergencyHint} or go to the nearest urgent care or emergency department right away.`,
      askLocationForEmergency: !countryRegion.trim(),
    };
  },

  evaluateVitalReading(vital: VitalMeasurement, countryRegion: string): EmergencyAssessment | null {
    const emergencyHint = this.emergencyNumberHintForRegion(countryRegion);
    const sys = vital.systolicBp;
    const dia = vital.diastolicBp;
    if (sys !== null && dia !== null && (sys >= 180 || dia >= 120)) {
      return {
        isUrgent: true,
        title: `Very high blood pressure reading (${sys}/${dia} mmHg)`,
        guidance: `Readings at or above 180/120 mmHg can be a medical urgency, especially with chest pain, shortness of breath, vision changes, or severe headache. Please seek prompt medical assessment or contact local emergency services ${emergencyHint}.`,
        askLocationForEmergency: !countryRegion.trim(),
      };
    }
    const glu = vital.glucoseMmol;
    if (glu !== null && (glu < 3.0 || glu >= 18.0)) {
      const kind = glu < 3.0 ? "Severely low blood glucose" : "Very high blood glucose";
      return {
        isUrgent: true,
        title: `${kind} (${glu.toFixed(1)} mmol/L)`,
        guidance: `This glucose reading is outside safe routine levels. If you feel confused, shaky, drowsy, short of breath, or unwell, seek urgent medical care or contact local emergency services ${emergencyHint} immediately.`,
        askLocationForEmergency: !countryRegion.trim(),
      };
    }
    return null;
  },
};
