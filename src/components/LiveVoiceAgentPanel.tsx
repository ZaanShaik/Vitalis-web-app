import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Volume2,
} from "lucide-react";
import { CHATBOT_ROLE_META } from "../services/aiClient";
import { ClinicalEvaluator } from "../utils/clinicalEvaluator";
import type {
  ChatbotRole,
  LabBiomarker,
  Medication,
  UserProfile,
  VitalMeasurement,
} from "../types/vitalis";
import { SectionKicker, VitalisPrimaryButton, VitalisSecondaryButton } from "./VitalisUi";

export type LiveVoiceName = "Zephyr" | "Kore" | "Puck" | "Charon" | "Fenrir";

const VOICE_OPTIONS: Array<{ id: LiveVoiceName; label: string; hint: string }> = [
  { id: "Zephyr", label: "Zephyr", hint: "Warm & balanced" },
  { id: "Kore", label: "Kore", hint: "Calm & clear" },
  { id: "Puck", label: "Puck", hint: "Friendly & upbeat" },
  { id: "Charon", label: "Charon", hint: "Steady & composed" },
  { id: "Fenrir", label: "Fenrir", hint: "Crisp & direct" },
];

type VoiceStatus = "idle" | "connecting" | "listening" | "speaking" | "error";

function resampleFloat32(
  input: Float32Array,
  fromSampleRate: number,
  toSampleRate: number
): Float32Array {
  if (fromSampleRate === toSampleRate || fromSampleRate <= 0) {
    return input;
  }
  const ratio = fromSampleRate / toSampleRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    output[i] = s0 + (s1 - s0) * frac;
  }
  return output;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm24kToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(byteLen / 2);
  const float32 = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export const LiveVoiceAgentPanel: React.FC<{
  isOnline: boolean;
  selectedRole: ChatbotRole;
  profile: UserProfile | null;
  vitals: VitalMeasurement[];
  biomarkers: LabBiomarker[];
  medications: Medication[];
  onTurnCommitted: (userText: string, assistantText: string) => void;
}> = ({
  isOnline,
  selectedRole,
  profile,
  vitals,
  biomarkers,
  medications,
  onTurnCommitted,
}) => {
  const [voiceName, setVoiceName] = useState<LiveVoiceName>("Zephyr");
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveUserText, setLiveUserText] = useState("");
  const [liveAssistantText, setLiveAssistantText] = useState("");
  const [micLevel, setMicLevel] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  const isMutedRef = useRef(false);
  const statusRef = useRef<VoiceStatus>("idle");
  const userBufRef = useRef("");
  const assistantBufRef = useRef("");
  const onTurnCommittedRef = useRef(onTurnCommitted);

  useEffect(() => {
    onTurnCommittedRef.current = onTurnCommitted;
  }, [onTurnCommitted]);

  const setStatusSync = (next: VoiceStatus) => {
    statusRef.current = next;
    setStatus(next);
  };

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const commitTurnIfPresent = useCallback(() => {
    const u = userBufRef.current.trim();
    const a = assistantBufRef.current.trim();
    if (u || a) {
      onTurnCommittedRef.current(u, a);
    }
    userBufRef.current = "";
    assistantBufRef.current = "";
    setLiveUserText("");
    setLiveAssistantText("");
  }, []);

  const cleanupSession = useCallback(
    (preserveError = false) => {
      commitTurnIfPresent();
      stopPlaybackQueue();

      if (processorRef.current) {
        try {
          processorRef.current.disconnect();
          processorRef.current.onaudioprocess = null;
        } catch {
          // ignore
        }
        processorRef.current = null;
      }

      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.disconnect();
        } catch {
          // ignore
        }
        sourceNodeRef.current = null;
      }

      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }

      if (inputCtxRef.current) {
        void inputCtxRef.current.close().catch(() => {});
        inputCtxRef.current = null;
      }

      if (outputCtxRef.current) {
        void outputCtxRef.current.close().catch(() => {});
        outputCtxRef.current = null;
      }

      if (wsRef.current) {
        try {
          if (wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: "stop" }));
          }
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      isMutedRef.current = false;
      setIsMuted(false);
      setMicLevel(0);
      if (!preserveError) {
        setStatusSync("idle");
      }
    },
    [commitTurnIfPresent, stopPlaybackQueue]
  );

  useEffect(() => {
    return () => {
      cleanupSession(true);
    };
  }, [cleanupSession]);

  const schedulePcmChunk = useCallback((base64Pcm: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;

    if (outCtx.state === "suspended") {
      void outCtx.resume().catch(() => {});
    }

    const samples = base64Pcm24kToFloat32(base64Pcm);
    if (samples.length === 0) return;

    const audioBuffer = outCtx.createBuffer(1, samples.length, 24000);
    audioBuffer.getChannelData(0).set(samples);

    const source = outCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outCtx.destination);

    const now = outCtx.currentTime;
    const startAt = Math.max(now + 0.015, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(source);
    setStatusSync("speaking");

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0 && statusRef.current === "speaking") {
        setStatusSync("listening");
      }
    };

    source.start(startAt);
  }, []);

  const startVoiceSession = async () => {
    if (!isOnline) {
      setErrorMessage("Live Voice Agent requires an active internet connection.");
      return;
    }

    cleanupSession();
    setErrorMessage(null);
    setStatusSync("connecting");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone capture is not supported in this browser.");
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (micErr) {
        const msg = micErr instanceof Error ? micErr.message.toLowerCase() : "";
        if (msg.includes("permission") || msg.includes("denied") || msg.includes("notallowed")) {
          throw new Error(
            "Microphone access was blocked. Allow microphone permission in your browser (or open the published app URL in its own tab) to speak with the voice agent."
          );
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      streamRef.current = stream;

      const inputAudioCtx = new AudioContext({ sampleRate: 16000 });
      const outputAudioCtx = new AudioContext({ sampleRate: 24000 });
      if (inputAudioCtx.state === "suspended") await inputAudioCtx.resume();
      if (outputAudioCtx.state === "suspended") await outputAudioCtx.resume();
      inputCtxRef.current = inputAudioCtx;
      outputCtxRef.current = outputAudioCtx;

      const verifiedContext = ClinicalEvaluator.buildVerifiedContextBlock({
        profile,
        vitals,
        biomarkers,
        medications,
      });

      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${wsProtocol}//${window.location.host}/api/ai/live-voice`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "start",
            role: selectedRole,
            voiceName,
            verifiedContext,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
          };

          if (msg.type === "ready") {
            setStatusSync("listening");

            const source = inputAudioCtx.createMediaStreamSource(stream);
            const processor = inputAudioCtx.createScriptProcessor(4096, 1, 1);
            sourceNodeRef.current = source;
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              if (isMutedRef.current || wsRef.current?.readyState !== WebSocket.OPEN) {
                return;
              }
              const rawChannel = e.inputBuffer.getChannelData(0);

              let sumSq = 0;
              for (let i = 0; i < rawChannel.length; i += 8) {
                sumSq += rawChannel[i] * rawChannel[i];
              }
              const rms = Math.sqrt(sumSq / Math.max(1, rawChannel.length / 8));
              setMicLevel(Math.min(1, rms * 5));

              const pcm16k = resampleFloat32(rawChannel, inputAudioCtx.sampleRate, 16000);
              const base64Audio = float32ToPcm16Base64(pcm16k);
              wsRef.current.send(JSON.stringify({ type: "audio", data: base64Audio }));
            };

            source.connect(processor);
            processor.connect(inputAudioCtx.destination);
            return;
          }

          if (msg.type === "input_transcript" && msg.text) {
            userBufRef.current = `${userBufRef.current} ${msg.text}`.trim();
            setLiveUserText(userBufRef.current);
            return;
          }

          if (msg.type === "output_transcript" && msg.text) {
            assistantBufRef.current = `${assistantBufRef.current}${msg.text}`;
            setLiveAssistantText(assistantBufRef.current);
            return;
          }

          if (msg.type === "audio" && msg.data) {
            schedulePcmChunk(msg.data);
            return;
          }

          if (msg.type === "interrupted") {
            stopPlaybackQueue();
            commitTurnIfPresent();
            setStatusSync("listening");
            return;
          }

          if (msg.type === "turn_complete") {
            commitTurnIfPresent();
            if (activeSourcesRef.current.size === 0) {
              setStatusSync("listening");
            }
            return;
          }

          if (msg.type === "error") {
            setErrorMessage(msg.message || "Voice agent encountered an error.");
            setStatusSync("error");
            cleanupSession(true);
            return;
          }

          if (msg.type === "closed") {
            if (statusRef.current !== "error" && statusRef.current !== "idle") {
              cleanupSession(false);
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        setErrorMessage("Could not maintain live voice WebSocket connection.");
        setStatusSync("error");
        cleanupSession(true);
      };

      ws.onclose = () => {
        if (statusRef.current !== "idle" && statusRef.current !== "error") {
          cleanupSession(false);
        }
      };
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Unable to start voice conversation.");
      setStatusSync("error");
      cleanupSession(true);
    }
  };

  const toggleMute = () => {
    const next = !isMutedRef.current;
    isMutedRef.current = next;
    setIsMuted(next);
    if (next) setMicLevel(0);
  };

  const isActive = status === "connecting" || status === "listening" || status === "speaking";

  return (
    <div className="rounded-[24px] border border-[#171E19]/15 bg-white p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors ${
              isActive
                ? status === "speaking"
                  ? "bg-[#266F4B] text-white"
                  : "bg-[#CA0013] text-white"
                : "bg-[#171E19] text-white"
            }`}
          >
            {status === "connecting" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : status === "speaking" ? (
              <Volume2 className="h-5 w-5" />
            ) : (
              <Radio className="h-5 w-5" />
            )}
            {isActive && !isMuted ? (
              <span
                className="absolute -inset-1 rounded-2xl border-2 border-[#CA0013]/40 transition-transform duration-75 pointer-events-none"
                style={{ transform: `scale(${1 + micLevel * 0.18})` }}
              />
            ) : null}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <SectionKicker>Gemini Live Voice Agent · {CHATBOT_ROLE_META[selectedRole].displayName}</SectionKicker>
              {isActive ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#E4EFE9] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#174B31]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#266F4B] animate-pulse" />
                  {status === "connecting"
                    ? "Connecting"
                    : status === "speaking"
                      ? "Vitalis Speaking"
                      : isMuted
                        ? "Mic Muted"
                        : "Listening Live"}
                </span>
              ) : null}
            </div>
            <h2 className="mt-0.5 text-base font-extrabold text-[#171E19]">
              Real-Time Voice Conversation
            </h2>
            <p className="text-xs text-[#56645C]">
              Speak naturally about your vitals, labs, or medications and hear real-time answers saved to your chat transcript.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="live-voice-select" className="sr-only">
            Voice Persona
          </label>
          <select
            id="live-voice-select"
            value={voiceName}
            disabled={isActive}
            onChange={(e) => setVoiceName(e.target.value as LiveVoiceName)}
            className="rounded-full border border-[#B7C6C2] bg-[#EEEBE3]/60 px-3 py-2 text-xs font-bold text-[#171E19] focus:border-[#171E19] focus:outline-none disabled:opacity-60"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                Voice: {v.label} ({v.hint})
              </option>
            ))}
          </select>

          {!isActive ? (
            <VitalisPrimaryButton
              icon={<Mic className="h-4 w-4" />}
              onClick={() => void startVoiceSession()}
              disabled={!isOnline}
            >
              Start Voice Chat
            </VitalisPrimaryButton>
          ) : (
            <>
              <VitalisSecondaryButton
                icon={isMuted ? <MicOff className="h-4 w-4 text-[#CA0013]" /> : <Mic className="h-4 w-4" />}
                onClick={toggleMute}
              >
                {isMuted ? "Unmute" : "Mute"}
              </VitalisSecondaryButton>
              <VitalisPrimaryButton
                icon={<PhoneOff className="h-4 w-4" />}
                onClick={() => cleanupSession(false)}
              >
                End Call
              </VitalisPrimaryButton>
            </>
          )}
        </div>
      </div>

      {/* Live Waveform & Transcript Strip */}
      {isActive ? (
        <div className="rounded-2xl border border-[#B7C6C2]/40 bg-[#EEEBE3]/50 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 h-5" aria-hidden="true">
              {[0.35, 0.7, 1, 0.85, 0.5, 0.9, 0.4].map((scale, idx) => {
                const heightPct =
                  status === "speaking"
                    ? 45 + ((idx % 3) * 20)
                    : isMuted
                      ? 18
                      : Math.max(20, Math.min(100, 20 + micLevel * scale * 85));
                return (
                  <span
                    key={idx}
                    className={`w-1 rounded-full transition-all duration-75 ${
                      status === "speaking" ? "bg-[#266F4B]" : "bg-[#CA0013]"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
              <span className="ml-2 text-xs font-bold text-[#171E19]">
                {status === "connecting"
                  ? "Connecting to Gemini Live…"
                  : status === "speaking"
                    ? "Speaking response (you can interrupt anytime)…"
                    : isMuted
                      ? "Microphone muted — tap Unmute to speak"
                      : "Listening — ask a question aloud"}
              </span>
            </div>
          </div>

          {liveUserText ? (
            <div className="text-xs text-[#171E19]">
              <span className="font-extrabold text-[#56645C]">You: </span>
              <span>{liveUserText}</span>
            </div>
          ) : null}
          {liveAssistantText ? (
            <div className="text-xs text-[#171E19]">
              <span className="font-extrabold text-[#266F4B]">Vitalis: </span>
              <span>{liveAssistantText}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[#CA0013]/35 bg-[#FCE6E8] px-3.5 py-2.5 text-xs font-semibold text-[#8C000E]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#CA0013]" />
          <span>{errorMessage}</span>
        </div>
      ) : null}
    </div>
  );
};
