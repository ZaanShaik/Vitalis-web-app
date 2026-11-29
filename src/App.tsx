import React, { useEffect } from "react";
import {
  Activity,
  Bot,
  Dumbbell,
  FileText,
  Home,
  MapPin,
  Pill,
  Stethoscope,
  UserCircle,
  Utensils,
  X,
} from "lucide-react";
import { GeminiConnectionBadge } from "./components/VitalisUi";
import { AssistantScreen } from "./screens/AssistantScreen";
import { ConsultationBriefScreen, ProfileAndDataScreen } from "./screens/BriefAndProfileScreens";
import { CareLocatorScreen } from "./screens/CareLocatorScreen";
import { DashboardScreen } from "./screens/DashboardScreen";
import { MedicationsScreen } from "./screens/MedicationsScreen";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { OriginalDocumentViewerScreen } from "./screens/OriginalDocumentViewerScreen";
import { ReportsScreen } from "./screens/ReportsScreen";
import { ReportVerificationScreen } from "./screens/ReportVerificationScreen";
import { VitalsScreen } from "./screens/VitalsScreen";
import { DietPlannerScreen, WorkoutPlannerScreen } from "./screens/WellnessPlannerScreens";
import { useVitalis, VitalisProvider } from "./store/VitalisContext";
import type { AppRoute, SecondaryRoute, TopRoute } from "./types/vitalis";

const PRIMARY_NAV: Array<{ route: TopRoute; label: string; icon: React.ReactNode }> = [
  { route: "home", label: "Home", icon: <Home className="h-4 w-4" /> },
  { route: "vitals", label: "Vitals", icon: <Activity className="h-4 w-4" /> },
  { route: "reports", label: "Reports", icon: <FileText className="h-4 w-4" /> },
  { route: "medications", label: "Meds", icon: <Pill className="h-4 w-4" /> },
  { route: "assistant", label: "AI Chat", icon: <Bot className="h-4 w-4" /> },
];

const SECONDARY_NAV: Array<{ route: SecondaryRoute; label: string; icon: React.ReactNode }> = [
  { route: "care_locator", label: "Nearby Care", icon: <MapPin className="h-4 w-4" /> },
  { route: "workout_planner", label: "Workout Planner", icon: <Dumbbell className="h-4 w-4" /> },
  { route: "diet_planner", label: "Diet Planner", icon: <Utensils className="h-4 w-4" /> },
  { route: "consultation_brief", label: "Doctor Brief", icon: <Stethoscope className="h-4 w-4" /> },
  { route: "profile_data", label: "Profile & Data", icon: <UserCircle className="h-4 w-4" /> },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  home: "Home",
  vitals: "Vitals & Weight",
  reports: "Medical Reports",
  medications: "Medications & Reminders",
  assistant: "AI Health Chatbot",
  care_locator: "Find Nearby Care",
  workout_planner: "AI Workout Planner",
  diet_planner: "AI Diet Planner",
  consultation_brief: "Doctor Consultation Brief",
  profile_data: "Profile & Data",
};

const VitalisShell: React.FC = () => {
  const {
    hydrated,
    isOnline,
    route,
    setRoute,
    openReportsPage,
    openMedicationsPage,
    state,
    uploadState,
    previewReport,
    statusBanner,
    clearStatusBanner,
  } = useVitalis();

  const handlePrimaryNav = (target: TopRoute) => {
    if (target === "reports") {
      openReportsPage({ focusFlagged: false });
    } else if (target === "medications") {
      openMedicationsPage("medications");
    } else {
      setRoute(target);
    }
  };

  useEffect(() => {
    if (!statusBanner) return;
    const t = window.setTimeout(() => clearStatusBanner(), 4000);
    return () => window.clearTimeout(t);
  }, [statusBanner, clearStatusBanner]);

  if (!hydrated) {
    return (
      <div className="min-h-screen vitalis-ambient-backdrop flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/vitalis-icon.png"
            alt="Vitalis"
            className="h-14 w-14 rounded-2xl border border-[#B7C6C2]/50 bg-white shadow-sm"
          />
          <p className="text-sm font-extrabold text-[#171E19]">Loading your health vault…</p>
        </div>
      </div>
    );
  }

  // Gate 1: Mandatory Human-in-the-loop verification
  if (uploadState.status === "verification") {
    return <ReportVerificationScreen />;
  }

  // Gate 2: Full-screen Original Document Viewer
  if (previewReport) {
    return <OriginalDocumentViewerScreen />;
  }

  // Gate 3: Onboarding flow
  if (!state.profile?.onboardingCompleted && !state.onboardingSkipped) {
    return <OnboardingScreen />;
  }

  const renderScreen = () => {
    switch (route) {
      case "home":
        return <DashboardScreen />;
      case "vitals":
        return <VitalsScreen />;
      case "reports":
        return <ReportsScreen />;
      case "medications":
        return <MedicationsScreen />;
      case "assistant":
        return <AssistantScreen />;
      case "care_locator":
        return <CareLocatorScreen />;
      case "workout_planner":
        return <WorkoutPlannerScreen />;
      case "diet_planner":
        return <DietPlannerScreen />;
      case "consultation_brief":
        return <ConsultationBriefScreen />;
      case "profile_data":
        return <ProfileAndDataScreen />;
      default:
        return <DashboardScreen />;
    }
  };

  return (
    <div className="min-h-screen vitalis-ambient-backdrop flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-[#B7C6C2]/40 bg-white/85 backdrop-blur-md px-4 py-6 justify-between z-30">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setRoute("home")}
            className="flex items-center gap-3 px-2 text-left"
          >
            <img
              src="/vitalis-icon.png"
              alt="Vitalis"
              className="h-10 w-10 rounded-xl border border-[#B7C6C2]/40 bg-white object-cover"
            />
            <div>
              <div className="text-lg font-extrabold tracking-tight text-[#171E19]">Vitalis</div>
              <div className="text-[11px] font-bold text-[#56645C]">Personal Health Vault</div>
            </div>
          </button>

          <nav className="space-y-1" aria-label="Primary navigation">
            <div className="px-2 pb-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#56645C]">
              Core Workspace
            </div>
            {PRIMARY_NAV.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handlePrimaryNav(item.route)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition-colors ${
                    active
                      ? "bg-[#171E19] text-white shadow-xs"
                      : "text-[#56645C] hover:bg-[#EEEBE3] hover:text-[#171E19]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <nav className="space-y-1" aria-label="Planners and Records">
            <div className="px-2 pb-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#56645C]">
              Planners & Tools
            </div>
            {SECONDARY_NAV.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => setRoute(item.route)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold transition-colors ${
                    active
                      ? "bg-[#CA0013] text-white shadow-xs"
                      : "text-[#56645C] hover:bg-[#EEEBE3] hover:text-[#171E19]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-2xl border border-[#B7C6C2]/40 bg-[#EEEBE3]/65 p-3 space-y-2">
          <GeminiConnectionBadge isOnline={isOnline} compact />
          <p className="text-[11px] leading-snug text-[#56645C]">
            Stored locally in IndexedDB. AI runs only when requested.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Clean 3-zone Top Header */}
        <header className="sticky top-0 z-20 border-b border-[#B7C6C2]/35 bg-[#EEEBE3]/85 backdrop-blur-md px-4 sm:px-6 py-3">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/vitalis-icon.png"
                alt="Vitalis"
                className="h-8 w-8 rounded-lg border border-[#B7C6C2]/50 bg-white md:hidden"
              />
              <div>
                <div className="text-sm sm:text-base font-extrabold text-[#171E19]">
                  {ROUTE_TITLES[route]}
                </div>
                <div className="text-[11px] font-semibold text-[#56645C] hidden sm:block">
                  {state.profile?.displayName
                    ? `${state.profile.displayName}${state.profile.isDemoProfile ? " · Sample Demo" : ""}`
                    : "Local-First Personal Health Manager"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden sm:block">
                <GeminiConnectionBadge isOnline={isOnline} compact />
              </div>
              <button
                type="button"
                onClick={() => setRoute("care_locator")}
                title="Find Nearby Care"
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                  route === "care_locator"
                    ? "border-[#171E19] bg-[#171E19] text-white"
                    : "border-[#B7C6C2] bg-white text-[#171E19] hover:bg-[#E6ECEA]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#CA0013]" />
                  <span className="hidden sm:inline">Care Map</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setRoute("consultation_brief")}
                title="Doctor Consultation Brief"
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                  route === "consultation_brief"
                    ? "border-[#171E19] bg-[#171E19] text-white"
                    : "border-[#B7C6C2] bg-white text-[#171E19] hover:bg-[#E6ECEA]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Stethoscope className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Brief</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setRoute("profile_data")}
                title="Profile & Data"
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                  route === "profile_data"
                    ? "border-[#CA0013] bg-[#CA0013] text-white"
                    : "border-[#B7C6C2] bg-white text-[#171E19] hover:bg-[#E6ECEA]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <UserCircle className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Profile</span>
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 pt-5 pb-24 md:pb-10">
          <div className="mx-auto max-w-5xl">{renderScreen()}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#B7C6C2]/50 bg-white/95 backdrop-blur-md px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {PRIMARY_NAV.map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handlePrimaryNav(item.route)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition-colors ${
                  active ? "bg-[#171E19] text-white" : "text-[#56645C]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {statusBanner ? (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 z-40 flex items-center gap-3 rounded-2xl bg-[#171E19] px-4 py-3 text-xs font-bold text-white shadow-xl border border-white/15"
        >
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={clearStatusBanner}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-[#B7C6C2] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
};

export const App: React.FC = () => (
  <VitalisProvider>
    <VitalisShell />
  </VitalisProvider>
);

export default App;
