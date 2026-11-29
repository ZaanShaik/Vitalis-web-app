import React, { useEffect, useRef, useState } from "react";
import { Bot, Loader2, Send, Trash2, User } from "lucide-react";
import {
  CharcoalHeroCard,
  EmergencyAlertBanner,
  FormattedHealthText,
  GeminiConnectionBadge,
  MedicalSafetyFooter,
  ScreenDisplayHeader,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "../components/VitalisUi";
import { LiveVoiceAgentPanel } from "../components/LiveVoiceAgentPanel";
import { CHATBOT_MODEL_META, CHATBOT_ROLE_META } from "../services/aiClient";
import { useVitalis } from "../store/VitalisContext";
import type { ChatbotModelMode, ChatbotRole } from "../types/vitalis";

const STARTER_PROMPTS: Record<ChatbotRole, string[]> = {
  HEALTH_GUIDE: [
    "Summarize what my recent blood pressure and labs show",
    "What healthy habits match my current work & sleep routine?",
    "Are there any missing measurements I should log next?",
  ],
  LAB_EXPLAINER: [
    "Explain my flagged lab biomarkers in simple plain English",
    "Compare my latest lab numbers against the printed lab ranges",
    "What follow-up questions should I ask about my cholesterol or HbA1c?",
  ],
  FITNESS_DIET_COACH: [
    "Suggest a knee-friendly weekly activity routine around my work hours",
    "What meals align with my allergies, labs, and dietary preference?",
    "How can I time dinner and sleep for better morning glucose?",
  ],
  DOCTOR_PREP: [
    "Give me 5 focused questions for my upcoming doctor visit",
    "What vitals and lab trends are most important to mention first?",
    "Summarize my active medications and recent changes clearly",
  ],
};

export const AssistantScreen: React.FC = () => {
  const {
    state,
    isOnline,
    selectedRole,
    setSelectedRole,
    selectedModelMode,
    setSelectedModelMode,
    streamState,
    assistantEmergencyBanner,
    dismissAssistantEmergency,
    dismissAssistantError,
    sendAssistantQuestion,
    appendVoiceTranscriptPair,
    clearChatHistory,
  } = useVitalis();

  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const { profile, vitals, biomarkers, medications, chatMessages } = state;
  const activeMedsCount = medications.filter((m) => m.isActive).length;
  const isBusy = streamState.status === "loading" || streamState.status === "streaming";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages.length, streamState]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isBusy) return;
    const text = input;
    setInput("");
    await sendAssistantQuestion(text);
  };

  return (
    <div className="space-y-5">
      <ScreenDisplayHeader
        kicker="Grounded Personal Assistant"
        title="AI Health Chatbot"
        subtitle="Educational guidance grounded in your saved profile, vitals, verified labs, and active medications."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <GeminiConnectionBadge isOnline={isOnline} compact />
            {chatMessages.length > 0 ? (
              <VitalisSecondaryButton
                icon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={clearChatHistory}
              >
                Clear Chat
              </VitalisSecondaryButton>
            ) : null}
          </div>
        }
      />

      <CharcoalHeroCard className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SectionKicker dark>Active Grounding Context</SectionKicker>
            <div className="mt-1 text-sm font-bold text-white tabular-nums">
              {profile?.displayName || "Profile"} · {vitals.length} vitals · {biomarkers.length}{" "}
              verified labs · {activeMedsCount} active meds
            </div>
          </div>
          <div className="flex rounded-full bg-[#212B24] p-1 border border-white/15 w-fit">
            {(Object.keys(CHATBOT_MODEL_META) as ChatbotModelMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSelectedModelMode(mode)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  selectedModelMode === mode
                    ? "bg-[#CA0013] text-white"
                    : "text-[#B7C6C2] hover:text-white"
                }`}
              >
                {CHATBOT_MODEL_META[mode].label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="text-xs font-bold text-[#B7C6C2]">
            Assistant Role: {CHATBOT_ROLE_META[selectedRole].shortDescription}
          </div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CHATBOT_ROLE_META) as ChatbotRole[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setSelectedRole(role)}
                className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                  selectedRole === role
                    ? "border-white bg-white text-[#171E19]"
                    : "border-white/20 bg-[#212B24] text-[#B7C6C2] hover:border-white/40"
                }`}
              >
                {CHATBOT_ROLE_META[role].displayName}
              </button>
            ))}
          </div>
        </div>
      </CharcoalHeroCard>

      {assistantEmergencyBanner ? (
        <EmergencyAlertBanner
          title={assistantEmergencyBanner.title}
          guidance={assistantEmergencyBanner.guidance}
          onDismiss={dismissAssistantEmergency}
        />
      ) : null}

      <LiveVoiceAgentPanel
        isOnline={isOnline}
        selectedRole={selectedRole}
        profile={profile}
        vitals={vitals}
        biomarkers={biomarkers}
        medications={medications}
        onTurnCommitted={appendVoiceTranscriptPair}
      />

      {/* Conversation Area */}
      <SophisticatedCard className="space-y-4">
        {chatMessages.length === 0 && streamState.status === "idle" ? (
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#171E19] text-white">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#171E19]">
                  Ask {CHATBOT_ROLE_META[selectedRole].displayName}
                </div>
                <div className="text-xs text-[#56645C]">
                  Tap a prompt below or type any question about your records.
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {STARTER_PROMPTS[selectedRole].map((prompt) => (
                <SelectableChip
                  key={prompt}
                  label={prompt}
                  selected={false}
                  onClick={() => sendAssistantQuestion(prompt)}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === "USER" ? "justify-end" : "justify-start"}`}
              >
                {msg.role === "ASSISTANT" ? (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#171E19] text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                ) : null}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    msg.role === "USER"
                      ? "bg-[#171E19] text-white"
                      : msg.isUrgentFlagged
                        ? "border border-[#CA0013]/40 bg-[#FCE6E8] text-[#171E19]"
                        : "border border-[#B7C6C2]/40 bg-white text-[#171E19]"
                  }`}
                >
                  {msg.role === "USER" ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <FormattedHealthText text={msg.content} />
                  )}
                </div>

                {msg.role === "USER" ? (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FCE6E8] text-[#CA0013]">
                    <User className="h-4 w-4" />
                  </div>
                ) : null}
              </div>
            ))}

            {streamState.status === "loading" ? (
              <div className="flex items-center gap-2.5 text-xs font-bold text-[#56645C]">
                <Loader2 className="h-4 w-4 animate-spin text-[#CA0013]" />
                <span>Reviewing your verified records…</span>
              </div>
            ) : null}

            {streamState.status === "streaming" ? (
              <div className="flex gap-3 justify-start">
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#171E19] text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="max-w-[85%] rounded-2xl border border-[#B7C6C2]/40 bg-white px-4 py-3">
                  <FormattedHealthText text={streamState.partialText} />
                </div>
              </div>
            ) : null}

            <div ref={endRef} />
          </div>
        )}

        {streamState.status === "error" ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CA0013]/35 bg-[#FCE6E8] px-3.5 py-2.5 text-xs text-[#8C000E]">
            <span className="font-bold">{streamState.message}</span>
            <button
              type="button"
              onClick={dismissAssistantError}
              className="font-extrabold underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Composer */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isBusy}
            placeholder="Ask about your labs, vitals, medications, or visit prep…"
            className="flex-1 rounded-full border border-[#B7C6C2] bg-white px-4 py-2.5 text-sm text-[#171E19] focus:border-[#171E19] focus:outline-none"
          />
          <VitalisPrimaryButton
            type="submit"
            disabled={isBusy || !input.trim()}
            icon={
              isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />
            }
          >
            Send
          </VitalisPrimaryButton>
        </form>
      </SophisticatedCard>

      <MedicalSafetyFooter isDemo={Boolean(profile?.isDemoProfile)} />
    </div>
  );
};
