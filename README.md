# Vitalis — Personal Health Manager (Web)

Offline-first personal health management web application built with React, Vite, Tailwind CSS, TypeScript, Express, and `@google/genai`.

## Features

- **Local-First Health Vault**: Stores user profile, vitals, verified lab reports, medications, dose logs, reminders, and wellness plans locally in IndexedDB (with localStorage fallback).
- **4-Step Onboarding & Sample Demo**: Guided setup plus a clearly labelled `Alex Mercer (Sample)` demo dataset.
- **Vitals, Weight & BMI Tracking**: Multi-field logging, interactive SVG longitudinal trend charts, age-calibrated evaluations (Teenager `<18`, Adult `18–64`, Senior `65+`), and emergency reading alerts.
- **AI Medical Report Extraction & Verification Gate**: Upload PDFs or lab photos for server-side Gemini extraction (`/api/ai/extract-report`), followed by mandatory human-in-the-loop biomarker editing before saving.
- **Medications & Reminders**: Track active/paused prescriptions, daily Taken/Missed logs, missed-dose safety notices, and checkup/goal reminders with optional browser notifications.
- **Grounded AI Health Chatbot**: Streaming SSE assistant (`/api/ai/chat`) grounded in your verified local records, supporting 4 roles and Fast/Standard Gemini model modes with an emergency symptom guard.
- **AI Workout & Diet Planners**: Personalized weekly routines (`/api/ai/workout-plan`, `/api/ai/diet-plan`) respecting age, injuries, allergies, and work/sleep schedules, with PDF export.
- **Consultation Brief & Portability**: Structured doctor consultation brief, PDF export, `.doc` RTF export, and JSON backup/restore.

## Running Locally

```bash
npm install
cp .env.example .env   # Add GEMINI_API_KEY
npm run dev            # Runs Express + Vite on http://0.0.0.0:3000
```

## Production Build

```bash
npm run build
npm start
```
