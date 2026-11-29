import express, { type Request, type Response } from "express";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { Modality, type LiveServerMessage, type Session } from "@google/genai";
import {
  ALLOWED_LIVE_VOICES,
  LIVE_MODEL,
  ROLE_DIRECTIVES,
  createVitalisApp,
  formatFriendlyAiError,
  getGeminiClient,
} from "./serverApp.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

function attachLiveVoiceWebSocket(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    try {
      const url = new URL(req.url || "/", "http://localhost");
      if (url.pathname === "/api/ai/live-voice") {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit("connection", ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (clientWs: WebSocket) => {
    let session: Session | null = null;
    let sessionPromise: Promise<Session> | null = null;
    let closed = false;

    const sendToClient = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const closeGeminiSession = () => {
      if (session) {
        try {
          session.close();
        } catch {
          // ignore close errors
        }
        session = null;
      }
      sessionPromise = null;
    };

    clientWs.on("message", async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type?: string;
          role?: string;
          voiceName?: string;
          verifiedContext?: string;
          data?: string;
          text?: string;
        };

        if (msg.type === "start") {
          closeGeminiSession();

          const ai = getGeminiClient();
          const roleInfo = ROLE_DIRECTIVES[msg.role || "HEALTH_GUIDE"] || ROLE_DIRECTIVES.HEALTH_GUIDE;
          const voiceName = ALLOWED_LIVE_VOICES.has(msg.voiceName || "")
            ? String(msg.voiceName)
            : "Zephyr";

          const systemInstruction = [
            "You are Vitalis Voice Agent, a warm, clear, empathetic, educational personal health voice companion.",
            `ACTIVE ROLE: ${roleInfo.displayName} — ${roleInfo.directive}`,
            "",
            "SPEAKING & SAFETY RULES:",
            "1. Speak naturally and concisely in conversational sentences suited for voice playback (typically 2-4 clear sentences unless the user asks for deeper detail). Avoid reading markdown symbols or tables aloud.",
            "2. Ground every answer strictly in the verified personal health records provided below. If details like age, units, ranges, or symptoms are missing, mention that politely and ask a short follow-up question.",
            "3. NEVER diagnose diseases, prescribe medicines, advise changing or stopping prescriptions, or suggest how to compensate for a missed medication dose (refer dose questions to a clinician or pharmacist).",
            "4. Apply age-appropriate safeguards: avoid restrictive dieting or extreme exertion advice for teenagers (<18), and prioritize extra clinical caution for seniors (65+).",
            "5. If the user describes emergency symptoms (chest pain, trouble breathing, stroke signs, fainting, severe bleeding) or critical readings, immediately and calmly advise seeking emergency medical care right away.",
            "",
            "USER VERIFIED HEALTH RECORDS:",
            (msg.verifiedContext || "No records supplied.").slice(0, 12000),
          ].join("\n");

          sessionPromise = ai.live.connect({
            model: LIVE_MODEL,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction,
            },
            callbacks: {
              onopen: () => {
                if (!closed) {
                  sendToClient({ type: "ready", voiceName, model: LIVE_MODEL });
                }
              },
              onmessage: (message: LiveServerMessage) => {
                if (closed) return;
                const sc = message.serverContent;
                if (sc?.inputTranscription?.text) {
                  sendToClient({ type: "input_transcript", text: sc.inputTranscription.text });
                }
                if (sc?.outputTranscription?.text) {
                  sendToClient({ type: "output_transcript", text: sc.outputTranscription.text });
                }
                for (const part of sc?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendToClient({ type: "audio", data: part.inlineData.data });
                  }
                }
                if (sc?.interrupted) {
                  sendToClient({ type: "interrupted" });
                }
                if (sc?.turnComplete) {
                  sendToClient({ type: "turn_complete" });
                }
              },
              onerror: (err: unknown) => {
                console.error("Live API error:", err);
                sendToClient({
                  type: "error",
                  message: formatFriendlyAiError(err, "Voice session encountered a connection error."),
                });
              },
              onclose: () => {
                session = null;
                sessionPromise = null;
                if (!closed) {
                  sendToClient({ type: "closed" });
                }
              },
            },
          });

          session = await sessionPromise;
          return;
        }

        if (msg.type === "audio" && msg.data && sessionPromise) {
          const active = session ?? (await sessionPromise);
          active.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
          return;
        }

        if (msg.type === "text" && msg.text && sessionPromise) {
          const active = session ?? (await sessionPromise);
          active.sendRealtimeInput({
            text: msg.text,
          });
          return;
        }

        if (msg.type === "stop") {
          closeGeminiSession();
          sendToClient({ type: "closed" });
        }
      } catch (err) {
        console.error("live-voice ws message error:", err);
        sendToClient({
          type: "error",
          message: formatFriendlyAiError(err, "Unable to start real-time voice session."),
        });
      }
    });

    clientWs.on("close", () => {
      closed = true;
      closeGeminiSession();
    });
  });
}

async function startServer() {
  const app = createVitalisApp();

  if (process.env.NODE_ENV !== "production") {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const server = http.createServer(app);
  attachLiveVoiceWebSocket(server);

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Vitalis web server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
