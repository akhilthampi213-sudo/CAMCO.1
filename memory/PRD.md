# CAMCO — Product Requirements

## Original Problem Statement
Build CAMCO (Companion AI Management & Cognitive Organizer) — the ultimate AI personal companion as a **website**. Combines conversational intelligence with proactive personal-assistant capabilities inspired by JARVIS. Should feel like an AI operating system, not a chat app. Long-term memory, dynamic UI cards inside the conversation, wake word support, voice interaction, and multi-domain capabilities (planner, calendar, notes, study, habits, reminders).

## Architecture
- **Backend**: FastAPI + MongoDB (motor) + emergentintegrations LlmChat with Gemini 3 Flash. JWT auth (httpOnly cookie + Bearer). SSE streaming for chat.
- **Frontend**: React 19 + React Router + Tailwind + Framer Motion + Web Speech API.
- **Auth**: Simple email/password, JWT (7d).
- **AI**: Gemini 3 Flash (`gemini-3-flash-preview`) via Emergent Universal Key.
- **Voice**: Browser Web Speech API for STT + TTS; wake word detection via continuous recognition (regex `hey camco`).

## Personas
- Daniel — student/professional who wants a proactive AI companion for schedule, study, habits, reminders.

## Implemented (2026-07-03)
- Email/password auth (register/login/logout/me) with JWT + cookie
- Long-term memory store with permissioned CRUD (`/api/memory`)
- Task / Reminder / Habit / Note CRUD
- SSE chat streaming with Gemini 3 Flash + memory context injection
- AI action protocol (```camco```) so assistant creates tasks/reminders/habits/notes/memories inline
- AI card protocol (```camco_card```) for timetable / study plan / workout / checklist / summary / chart
- Voice: STT (Web Speech), TTS (SpeechSynthesis), wake word "Hey/OK CAMCO"
- Animated Orb component with 5 states (idle/listening/thinking/speaking/error), breathing + ripple + particles
- Home dashboard: Orb + Clock/Greeting + Weather (open-meteo) + Battery + Network + Task summary + Next Reminder
- Conversation area with user bubbles + assistant text + inline generated cards + action summary
- Memory drawer for viewing / adding / deleting stored memories
- Bottom input bar: text input + push-to-talk mic + wake word toggle + quick action buttons
- Glassmorphism design tokens, dark AMOLED base, IBM Plex/Outfit/JetBrains fonts

## Deferred / P1 Backlog
- Conversational onboarding flow (name/goals/routine capture)
- Camera intelligence (OCR / math solver / plant/food recognition)
- External calendar sync (Google/Outlook)
- Offline mode with IndexedDB cache
- Multi-model AI router (Claude/GPT/Gemini)
- Push notifications for reminders (browser Notifications API + service worker)
- Analytics/charts for habit progress
- Light theme toggle
- Custom TTS voice picker UI (already selectable programmatically)

## Next Actions
- Add browser notification permission + service worker to fire reminders even when tab is background
- Onboarding conversation on first login
- Habit tracking charts and streak visualization
