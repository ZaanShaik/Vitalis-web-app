import express, { type Request, type Response } from "express";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  Modality,
  Type,
  type Content,
  type LiveServerMessage,
  type Session,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const FAST_MODEL = "gemini-3.1-flash-lite";
const STANDARD_MODEL = "gemini-4-hydrogen";
const LIVE_MODEL = "gemini-3.8-live";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatFriendlyAiError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (raw === "GEMINI_API_KEY_MISSING") {
    return "Gemini API key is not configured. Please check Settings > Secrets.";
  }
  const lower = raw.toLowerCase();
  if (lower.includes("max tokens") || lower.includes("max_tokens")) {
    return "This document had more lab rows than could fit in a single AI response. Try uploading fewer pages (or a clearer photo of the results table), tap Retry AI, or Enter Values Manually.";
  }
  if (lower.includes("quota") || lower.includes("429") || lower.includes("rate-limit") || lower.includes("resource_exhausted")) {
    return "Gemini AI request limit reached temporarily. Please wait a moment and try again.";
  }
  if (lower.includes("high demand") || lower.includes("503") || lower.includes("unavailable")) {
    return "Gemini AI servers are experiencing brief high traffic right now. Please tap Retry in a few seconds.";
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return "Gemini API key was rejected. Please verify your API key in Settings > Secrets.";
  }
  return raw.trim() || fallback;
}

const extractionSchema = {
  type: Type.OBJECT,
  properties: {
    reportTitle: {
      type: Type.STRING,
      description: "Short document title such as Complete Blood Count or Lipid Panel",
    },
    reportDateIso: {
      type: Type.STRING,
      description: "Report collection/issue date in YYYY-MM-DD format, or empty string if unreadable",
    },
    labSource: {
      type: Type.STRING,
      description: "Laboratory or clinic name printed on document, or empty string if unreadable",
    },
    summarySimple: {
      type: Type.STRING,
      description: "2-3 plain sentences summarizing extracted findings without diagnosing",
    },
    summaryDetailed: {
      type: Type.STRING,
      description: "3-4 sentences covering general educational context and clinician follow-up questions",
    },
    unreadableOrMissingNotes: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Any blurred, cropped, missing, or ambiguous values or units",
    },
    urgentNotice: {
      type: Type.STRING,
      description: "Non-diagnostic urgent notice ONLY if critical values appear, else empty string",
      nullable: true,
    },
    biomarkers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          testName: { type: Type.STRING, description: "Exact test or biomarker name from the document" },
          valueText: { type: Type.STRING, description: "Exact reported value as text, or UNREADABLE if illegible" },
          numericValue: { type: Type.NUMBER, description: "Parsed numeric value if clear, else null", nullable: true },
          unit: { type: Type.STRING, description: "Reported unit, or empty string if absent" },
          referenceRangeText: { type: Type.STRING, description: "Laboratory-printed reference range verbatim, or Not stated on report" },
          refMin: { type: Type.NUMBER, description: "Lower bound if numeric, else null", nullable: true },
          refMax: { type: Type.NUMBER, description: "Upper bound if numeric, else null", nullable: true },
          labFlag: {
            type: Type.STRING,
            enum: ["NORMAL", "HIGH", "LOW", "ABNORMAL", "UNKNOWN"],
            description: "Flag indicated by the laboratory or its printed reference range",
          },
          simpleExplanation: { type: Type.STRING, description: "1 brief sentence (max 15 words) explaining what this test measures" },
          detailedExplanation: { type: Type.STRING, description: "1 brief educational sentence (max 25 words) on context or doctor questions" },
          isUncertain: { type: Type.BOOLEAN, description: "True if value, unit, or reference range is partially unreadable or ambiguous" },
          uncertaintyNote: { type: Type.STRING, description: "Why this field needs manual check, or empty string if clear" },
        },
        required: ["testName", "valueText", "unit", "referenceRangeText", "labFlag", "simpleExplanation", "isUncertain"],
      },
    },
  },
  required: ["reportTitle", "reportDateIso", "labSource", "summarySimple", "summaryDetailed", "unreadableOrMissingNotes", "biomarkers"],
};

const plannerSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Clear title for the personalized weekly plan" },
    overview: { type: Type.STRING, description: "2-3 plain-text sentences summarizing how the plan fits the user's schedule, goals, and profile" },
    safetyGuidance: { type: Type.STRING, description: "Age-aware, injury-aware, and condition/allergy-aware safety notes and when to check with a clinician" },
    extraTip: { type: Type.STRING, description: "Practical hydration, sleep alignment, or shopping/recovery tip" },
    days: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dayLabel: { type: Type.STRING, description: "Day label such as Day 1 (Monday)" },
          focusTitle: { type: Type.STRING, description: "Session or daily nutrition focus title" },
          items: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "3-4 clear concise items (exercises or meals) in plain text without asterisks or hashtags",
          },
          note: { type: Type.STRING, description: "Short timing or modification note aligned to work/sleep hours" },
        },
        required: ["dayLabel", "focusTitle", "items"],
      },
    },
  },
  required: ["title", "overview", "safetyGuidance", "extraTip", "days"],
};

const ROLE_DIRECTIVES: Record<string, { displayName: string; directive: string }> = {
  HEALTH_GUIDE: {
    displayName: "Health Guide",
    directive:
      "Act as a comprehensive personal health information guide explaining the user's verified vitals, reports, and medications.",
  },
  LAB_EXPLAINER: {
    displayName: "Lab Explainer",
    directive:
      "Focus specifically on breaking down verified laboratory biomarkers, comparing values strictly against printed lab reference ranges, and noting what doctors usually evaluate.",
  },
  FITNESS_DIET_COACH: {
    displayName: "Fitness & Diet Coach",
    directive:
      "Focus on practical, non-restrictive nutrition, hydration, sleep alignment, and safe physical activity tailored to the user's age, injuries, allergies, and daily schedule.",
  },
  DOCTOR_PREP: {
    displayName: "Doctor Visit Prep",
    directive:
      "Help the user organize concise symptom timelines, key verified readings, medication questions, and priority discussion points for an upcoming doctor appointment.",
  },
};

const app = express();
app.use(express.json({ limit: "25mb" }));

app.post("/api/ai/extract-report", async (req: Request, res: Response) => {
  try {
    const ai = getGeminiClient();
    const { payloads, ageContext, sexContext, regionContext } = req.body as {
      payloads: Array<{ data: string; mimeType: string }>;
      ageContext?: string;
      sexContext?: string;
      regionContext?: string;
    };

    if (!Array.isArray(payloads) || payloads.length === 0) {
      res.status(400).json({ error: "No report file payload provided." });
      return;
    }

    const promptText = [
      "Extract all laboratory/medical findings from the attached report for user verification.",
      `Patient context for age/sex-aware educational notes (do NOT invent values from this): ${ageContext || "User age: not provided."} ${sexContext || "Sex: not provided."} ${regionContext || "Region: not provided."}`,
      "Remember:",
      "- Preserve exact units and laboratory-printed reference ranges.",
      "- Flag any unreadable, missing, or uncertain numbers instead of guessing.",
      "- Keep explanations concise and plain text without * or #.",
    ].join("\n");

    const systemInstruction = [
      "You are a medical document extraction and educational explanation engine inside a personal health app.",
      "STRICT RULES:",
      "1. NEVER fabricate or guess any test name, numeric value, unit, date, or laboratory reference range.",
      "2. If any value, unit, or line is blurred, cut off, missing, or ambiguous, mark isUncertain=true and explain briefly in uncertaintyNote.",
      '3. Prefer the reference range printed directly on the uploaded report. If none is printed, set referenceRangeText to "Not stated on report".',
      "4. NEVER diagnose diseases, prescribe medications, or claim the user is medically healthy.",
      "5. Keep per-biomarker explanations very brief (under 15 words) and skip boilerplate clinic footers or disclaimers. Do not use markdown symbols (* or #).",
    ].join("\n");

    const parts = [
      ...payloads.map((p) => ({
        inlineData: {
          mimeType: p.mimeType,
          data: p.data,
        },
      })),
      { text: promptText },
    ];

    let lastErr: unknown;
    for (const model of [STANDARD_MODEL, FAST_MODEL]) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: { parts },
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: extractionSchema,
          },
        });
        const text = response.text;
        if (!text) throw new Error("The AI service returned an empty response.");
        res.json(JSON.parse(text));
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  } catch (err) {
    console.error("extract-report error:", err);
    res.status(500).json({ error: formatFriendlyAiError(err, "Failed to analyse report with Gemini AI.") });
  }
});

app.post("/api/ai/chat", async (req: Request, res: Response) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const ai = getGeminiClient();
    const { question, role, modelMode, verifiedContext, historyPairs } = req.body as {
      question: string;
      role: string;
      modelMode: string;
      verifiedContext: string;
      historyPairs: Array<{ role: string; content: string }>;
    };

    if (!question?.trim()) {
      sendEvent({ error: "Question cannot be empty." });
      res.end();
      return;
    }

    const roleInfo = ROLE_DIRECTIVES[role] || ROLE_DIRECTIVES.HEALTH_GUIDE;
    const preferredModel = modelMode === "FAST_LITE" ? FAST_MODEL : STANDARD_MODEL;
    const fallbackModel = preferredModel === FAST_MODEL ? STANDARD_MODEL : FAST_MODEL;

    const systemInstruction = [
      "You are Vitalis, a cautious, empathetic, educational personal health information chatbot.",
      `ACTIVE ROLE: ${roleInfo.displayName} — ${roleInfo.directive}`,
      "",
      "MANDATORY SAFETY & ANTI-HALLUCINATION RULES:",
      "1. Use ONLY the verified user profile, vitals, verified lab results, and active medications provided in the verified context.",
      "2. Explicitly respect missing information: if essential context (such as age, sex, lab units, reference ranges, or symptom duration) is missing, say so clearly and ask brief clarifying questions.",
      "3. NEVER pretend to have seen a document not included in the verified context, and NEVER invent values or medical history.",
      "4. NEVER diagnose diseases, prescribe medicines, advise changing/stopping prescriptions, or tell users how to compensate for a missed medication dose (always refer medication dose changes or missed-dose advice to their clinician or pharmacist).",
      "5. Clearly structure answers with clean numbered sections: (1) Recorded Facts from Your Profile & Labs, (2) General Educational Context, and (3) Missing Info or Questions for Your Doctor.",
      "6. Apply age-appropriate safeguards: avoid restrictive dieting or extreme exercise advice for teenagers (<18), and highlight extra clinical caution for seniors (65+) or users with chronic conditions.",
      "7. If symptoms or values suggest a potential emergency, immediately advise seeking urgent local medical care without delaying or attempting to diagnose.",
      "",
      "STRICT OUTPUT FORMATTING RULE:",
      'Write in clean plain readable text. Use numbered headings (e.g. "1. Recorded Facts") and simple hyphen bullets ("- "). NEVER output asterisks (* or **), markdown hashtags (#, ##, ###), backticks (`), or divider dashes (---).',
    ].join("\n");

    const history: Content[] = [
      {
        role: "user",
        parts: [
          {
            text: `Here are my verified health records for this conversation (do not invent beyond these):\n${verifiedContext}`,
          },
        ],
      },
      {
        role: "model",
        parts: [
          {
            text: "Understood. I will answer strictly from your verified records and clearly note any missing details.",
          },
        ],
      },
    ];

    let expectUser = true;
    for (const item of (historyPairs || []).slice(-10)) {
      const clean = (item.content || "").trim();
      if (!clean) continue;
      const isUserTurn = item.role.toUpperCase() === "USER";
      if (isUserTurn && expectUser) {
        history.push({ role: "user", parts: [{ text: clean }] });
        expectUser = false;
      } else if (!isUserTurn && !expectUser) {
        history.push({ role: "model", parts: [{ text: clean }] });
        expectUser = true;
      }
    }
    if (!expectUser && history.length >= 3) {
      history.pop();
    }

    let emitted = false;
    let lastErr: unknown;
    for (const model of [preferredModel, fallbackModel]) {
      try {
        const chat = ai.chats.create({
          model,
          config: { systemInstruction },
          history,
        });
        const stream = await chat.sendMessageStream({ message: question });
        for await (const chunk of stream) {
          const piece = chunk.text ?? "";
          if (piece) {
            emitted = true;
            sendEvent({ chunk: piece });
          }
        }
        if (emitted) {
          sendEvent({ done: true });
          res.end();
          return;
        }
      } catch (err) {
        lastErr = err;
        if (emitted) break;
      }
    }
    throw lastErr || new Error("AI assistant returned an empty response.");
  } catch (err) {
    console.error("chat stream error:", err);
    sendEvent({ error: formatFriendlyAiError(err, "Unable to reach Gemini AI assistant.") });
    res.end();
  }
});

app.post("/api/ai/workout-plan", async (req: Request, res: Response) => {
  try {
    const ai = getGeminiClient();
    const { contextBlock, goalFocus, equipment, daysPerWeek, durationMinutes, customNotes } = req.body as {
      contextBlock: string;
      goalFocus: string;
      equipment: string;
      daysPerWeek: number;
      durationMinutes: number;
      customNotes?: string;
    };

    const systemInstruction = [
      "You are a careful educational wellness & lifestyle planner inside Vitalis.",
      "STRICT RULES:",
      "1. Respect age safeguards: for teenagers (<18), NEVER suggest calorie restriction, weight-loss deficits, or extreme exertion; focus on balanced nutrition, growth-supporting meals, and fun sustainable movement. For seniors (65+), prioritize joint safety, balance, hydration, and gradual progression.",
      "2. Strictly avoid any foods matching the user's stated allergies/intolerances and avoid exercises aggravating stated injuries or conditions.",
      "3. Align workout and meal timings with the user's stated work schedule, sleep schedule, and lifestyle habits.",
      "4. Never diagnose diseases, prescribe supplements/medications, or promise medical cures.",
      "5. Keep each day concise (3-4 clear bullets) and output plain readable text without markdown symbols (*, **, #).",
    ].join("\n");

    const prompt = [
      `Create a practical ${daysPerWeek}-day weekly workout plan (${durationMinutes} minutes per session).`,
      `Workout Goal Focus: ${goalFocus}`,
      `Available Equipment / Location: ${equipment}`,
      `Additional User Notes: ${customNotes?.trim() || "None"}`,
      "",
      "User Health & Routine Context:",
      contextBlock,
      "",
      "Requirements:",
      `- Include ${daysPerWeek} workout days scheduled around the user's work hours and sleep timing.`,
      "- Respect all injuries/limitations, age group, and elevated BP/vital cautions.",
      "- Keep each day concise (3-4 bullet items: Warm-up, Main Exercises with sets/reps, Cool-down) in plain text without * or #.",
    ].join("\n");

    let lastErr: unknown;
    for (const model of [STANDARD_MODEL, FAST_MODEL]) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: plannerSchema,
          },
        });
        const text = response.text;
        if (!text) throw new Error("AI returned an empty workout plan.");
        res.json(JSON.parse(text));
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  } catch (err) {
    console.error("workout-plan error:", err);
    res.status(500).json({ error: formatFriendlyAiError(err, "Failed to generate workout plan.") });
  }
});

app.post("/api/ai/diet-plan", async (req: Request, res: Response) => {
  try {
    const ai = getGeminiClient();
    const { contextBlock, goalFocus, mealsPerDay, prepStyle, exclusionsNotes } = req.body as {
      contextBlock: string;
      goalFocus: string;
      mealsPerDay: string;
      prepStyle: string;
      exclusionsNotes?: string;
    };

    const systemInstruction = [
      "You are a careful educational wellness & lifestyle planner inside Vitalis.",
      "STRICT RULES:",
      "1. Respect age safeguards: for teenagers (<18), NEVER suggest calorie restriction, weight-loss deficits, or extreme exertion; focus on balanced nutrition, growth-supporting meals, and fun sustainable movement. For seniors (65+), prioritize joint safety, balance, hydration, and gradual progression.",
      "2. Strictly avoid any foods matching the user's stated allergies/intolerances and avoid exercises aggravating stated injuries or conditions.",
      "3. Align workout and meal timings with the user's stated work schedule, sleep schedule, and lifestyle habits.",
      "4. Never diagnose diseases, prescribe supplements/medications, or promise medical cures.",
      "5. Keep each day concise (3-4 clear bullets) and output plain readable text without markdown symbols (*, **, #).",
    ].join("\n");

    const prompt = [
      "Create a practical 7-day personalized nutrition & meal plan.",
      `Nutrition Focus: ${goalFocus}`,
      `Daily Structure: ${mealsPerDay}`,
      `Cooking / Prep Style: ${prepStyle}`,
      `Extra Food Exclusions / Preferences: ${exclusionsNotes?.trim() || "None"}`,
      "",
      "User Health, Allergies, Labs & Schedule Context:",
      contextBlock,
      "",
      "Requirements:",
      `- Include 7 days (Day 1 to Day 7) with concise meals matching "${mealsPerDay}".`,
      "- Strictly exclude any stated allergies/intolerances and match dietary preferences.",
      "- Align meal timing notes with the user's work hours and sleep schedule.",
      "- Keep output concise and plain text without * or #.",
    ].join("\n");

    let lastErr: unknown;
    for (const model of [STANDARD_MODEL, FAST_MODEL]) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: plannerSchema,
          },
        });
        const text = response.text;
        if (!text) throw new Error("AI returned an empty diet plan.");
        res.json(JSON.parse(text));
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  } catch (err) {
    console.error("diet-plan error:", err);
    res.status(500).json({ error: formatFriendlyAiError(err, "Failed to generate diet plan.") });
  }
});

app.post("/api/ai/nearby-care", async (req: Request, res: Response) => {
  try {
    const ai = getGeminiClient();
    const {
      facilityType = "All Medical Facilities",
      query = "",
      locationText = "",
      lat = null,
      lng = null,
      regionHint = "",
    } = req.body as {
      facilityType?: string;
      query?: string;
      locationText?: string;
      lat?: number | null;
      lng?: number | null;
      regionHint?: string;
    };

    const hasCoords =
      typeof lat === "number" &&
      typeof lng === "number" &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180;

    const cleanLocation = locationText.trim() || regionHint.trim();
    if (!hasCoords && !cleanLocation) {
      res.status(400).json({
        error: "Please share your GPS location or enter a city, neighborhood, or postal code to search nearby care.",
      });
      return;
    }

    const facilityPhrase =
      facilityType && facilityType !== "All Medical Facilities"
        ? facilityType
        : "medical centers, clinics, health centers, and hospitals";

    const locationPhrase = hasCoords
      ? cleanLocation
        ? `near coordinates (${lat.toFixed(5)}, ${lng.toFixed(5)}) around ${cleanLocation}`
        : `near my current location (${lat.toFixed(5)}, ${lng.toFixed(5)})`
      : `in or near ${cleanLocation}`;

    const customFocus = query.trim() ? ` Focus specifically on: ${query.trim()}.` : "";

    const prompt = [
      `Find real ${facilityPhrase} ${locationPhrase}.${customFocus}`,
      "Group or highlight key options clearly (such as hospitals, medical centers, clinics, or community health centers), mention any verified details returned by Google Maps (such as address, opening status/hours if available, or care type), and note practical guidance for calling ahead or emergency care.",
    ].join(" ");

    const systemInstruction = [
      "You help Vitalis users locate real nearby medical centers, clinics, health centers, hospitals, urgent care, and pharmacies using Google Maps grounding.",
      "STRICT RULES:",
      "1. Rely strictly on the real places returned via Google Maps grounding. NEVER invent or fabricate facility names, street addresses, phone numbers, hours, or ratings.",
      "2. Keep clinical safety in mind: if the query mentions acute or life-threatening symptoms, advise contacting local emergency services immediately.",
      "3. Write in clean plain readable text using numbered items or simple hyphen bullets ('- '). NEVER use markdown asterisks (* or **), hashtags (#, ##, ###), or backticks.",
    ].join("\n");

    const response = await ai.models.generateContent({
      model: STANDARD_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        tools: [{ googleMaps: {} }],
        ...(hasCoords
          ? {
              toolConfig: {
                retrievalConfig: {
                  latLng: {
                    latitude: lat,
                    longitude: lng,
                  },
                },
              },
            }
          : {}),
      },
    });

    const summaryText = (response.text ?? "").trim();
    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

    const seenKeys = new Set<string>();
    const places: Array<{
      placeId: string;
      title: string;
      uri: string;
      text: string;
      reviewSnippets: Array<{
        title?: string;
        googleMapsUri?: string;
        relativePublishTimeDescription?: string;
        authorName?: string;
      }>;
    }> = [];

    for (const chunk of rawChunks) {
      const m = chunk.maps;
      if (!m) continue;
      const title = (m.title ?? "").trim();
      const uri = (m.uri ?? "").trim();
      const placeId = (m.placeId ?? "").trim();
      if (!title && !uri) continue;

      const dedupeKey = placeId || uri || title.toLowerCase();
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const rawSnippets = [
        ...(m.placeAnswerSources?.reviewSnippets ?? []),
        ...(m.placeAnswerSources?.reviewSnippet ?? []),
      ];
      const reviewSnippets = rawSnippets
        .slice(0, 3)
        .map((s) => ({
          title: s.title?.trim() || undefined,
          googleMapsUri: s.googleMapsUri?.trim() || undefined,
          relativePublishTimeDescription: s.relativePublishTimeDescription?.trim() || undefined,
          authorName: s.authorAttribution?.displayName?.trim() || undefined,
        }))
        .filter((s) => s.title || s.googleMapsUri);

      places.push({
        placeId,
        title: title || "Medical Facility",
        uri:
          uri ||
          (title
            ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(title)}`
            : ""),
        text: (m.text ?? "").trim(),
        reviewSnippets,
      });
    }

    const searchScopeLabel = hasCoords
      ? cleanLocation
        ? `GPS + ${cleanLocation}`
        : `Current GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`
      : cleanLocation;

    res.json({
      summaryText,
      places,
      searchScopeLabel,
    });
  } catch (err) {
    console.error("nearby-care error:", err);
    res
      .status(500)
      .json({ error: formatFriendlyAiError(err, "Failed to search nearby medical facilities.") });
  }
});

const ALLOWED_LIVE_VOICES = new Set(["Zephyr", "Kore", "Puck", "Charon", "Fenrir"]);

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
