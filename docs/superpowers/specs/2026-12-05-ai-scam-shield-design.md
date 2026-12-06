# AI Scam Shield — Design

## Intent
Rebuild a hackathon pitch concept ("AI Scam Shield") as a working app. A
user pastes suspicious content — an email, a message, a URL, or an "offer"
— into one box, and the app tells them whether it looks like a scam, why,
and what to do about it.

## Goals
- Single textarea input, with optional type hint chips (Email / Link /
  Message / Offer) the user can pick to help the model.
- Backend sends the content to Groq (LLM) with a scam-analysis prompt and
  gets back a structured verdict: risk level, scam category, specific red
  flags, a plain-English explanation, and actionable next steps.
- Frontend shows a clear result card: risk badge, red-flag list,
  explanation, recommended actions.
- Dark, shield/tech-themed UI consistent with the hackathon pitch deck.

## Non-goals
- No live fetching/crawling of URLs or web pages — analysis reasons over
  the pasted text/link itself, not the live resource.
- No accounts, login, or saved scan history in v1 (stateless, single
  session). Revisit if the user wants persistence later.
- Not a browser extension — a standalone web app.

## Anti-goals
- The model must not claim unqualified "100% safe" — it should hedge
  proportionally to its confidence.
- The model must not reflexively flag everything as dangerous — it needs
  to recognize ordinary, benign content as safe too, or the tool is
  useless.

## Constraints
- Groq API key lives only in the backend's `.env`, never sent to or
  readable from the frontend.
- Groq model: `llama-3.3-70b-versatile`.
- No live URL fetching (see Non-goals).
- No auth/persistence in v1.

## Approaches considered
Only one architecture was realistic given the explicit stack request
(Next.js frontend, Python backend, Groq for AI) — there was no
alternative split worth weighing (e.g. doing the AI call from a Next.js
API route was ruled out since the user explicitly wants a Python backend
for the AI piece).

## Architecture
- **Frontend:** Next.js (App Router, TypeScript, Tailwind CSS). One page:
  textarea + type chips + submit, result card on success, error banner on
  failure.
- **Backend:** Python FastAPI. Single `POST /analyze` endpoint taking
  `{content: str, type?: "email"|"link"|"message"|"offer"}`, calling Groq's
  chat completions API with a system prompt engineered for scam detection,
  forcing/parsing JSON output into a validated response shape:
  ```
  {
    risk_level: "safe" | "suspicious" | "dangerous",
    confidence: float (0-1),
    category: "phishing_email" | "fraudulent_website" | "fake_offer" |
              "suspicious_message" | "social_engineering" | "other" | "none",
    red_flags: string[],
    explanation: string,
    recommended_actions: string[]
  }
  ```
- Local dev: Next.js on :3000, FastAPI on :8000, CORS allowing the
  frontend origin only.

## Left to the builder
Exact JSON-mode retry strategy, Tailwind styling details, exact copy for
error states, request size limits.
