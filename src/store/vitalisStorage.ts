import type {
  ChatMessage,
  DoseLog,
  HealthReminder,
  LabBiomarker,
  MedicalReport,
  Medication,
  UserProfile,
  VitalMeasurement,
  WellnessPlan,
} from "../types/vitalis";

export interface VitalisPersistedState {
  profile: UserProfile | null;
  onboardingSkipped: boolean;
  vitals: VitalMeasurement[];
  reports: MedicalReport[];
  biomarkers: LabBiomarker[];
  medications: Medication[];
  doseLogs: DoseLog[];
  reminders: HealthReminder[];
  chatMessages: ChatMessage[];
  workoutPlan: WellnessPlan | null;
  dietPlan: WellnessPlan | null;
}

export const EMPTY_STATE: VitalisPersistedState = {
  profile: null,
  onboardingSkipped: false,
  vitals: [],
  reports: [],
  biomarkers: [],
  medications: [],
  doseLogs: [],
  reminders: [],
  chatMessages: [],
  workoutPlan: null,
  dietPlan: null,
};

const DB_NAME = "vitalis_health_vault";
const DB_VERSION = 1;
const STORE_NAME = "state";
const STATE_KEY = "root_state";
const LOCAL_STORAGE_KEY = "vitalis_health_state_v1";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
}

export async function loadPersistedState(): Promise<VitalisPersistedState> {
  try {
    const db = await openDb();
    const result = await new Promise<VitalisPersistedState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as VitalisPersistedState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (result) {
      return { ...EMPTY_STATE, ...result };
    }
  } catch {
    // Fall back to localStorage
  }

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      return { ...EMPTY_STATE, ...(JSON.parse(raw) as Partial<VitalisPersistedState>) };
    }
  } catch {
    // Ignore parse errors
  }

  return EMPTY_STATE;
}

export async function savePersistedState(state: VitalisPersistedState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return;
  } catch {
    // Fall back to localStorage without large binary data URLs if needed
  }

  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota failure
  }
}
