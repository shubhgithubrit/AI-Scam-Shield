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
- Groq API key lives only in the Next.js server environment
  (`.env.local`, read only by server-side code), never sent to or
  readable from the browser.
- Groq model: `llama-3.3-70b-versatile`.
- No live URL fetching (see Non-goals).
- No auth/persistence in v1.

## Approaches considered
Originally planned as a separate Next.js frontend + Python FastAPI
backend. Revised mid-build: the Python backend added setup friction
(venv/pip) for no real benefit, since the only backend job was "call
Groq and validate the JSON" — something a Next.js Route Handler does
just as well, server-side, with the key never reaching the browser. The
split-stack approach was dropped in favor of a single Next.js app, which
is simpler to run (one `npm install`, one `npm run dev`, no Python
needed).

## Architecture
- **Single Next.js app** (App Router, TypeScript, Tailwind CSS).
- **UI:** one page — textarea + type chips + submit, result card on
  success, error banner on failure.
- **API:** a Route Handler at `app/api/analyze/route.ts` (`POST`), running
  server-side only. Takes `{content: string, type?: "email"|"link"|"message"|"offer"}`,
  calls Groq's chat completions API (via the `groq-sdk` npm package) with
  a system prompt engineered for scam detection, forces/parses JSON
  output into a validated response shape:
  ```
  {
    risk_level: "safe" | "suspicious" | "dangerous",
    confidence: number (0-1),
    category: "phishing_email" | "fraudulent_website" | "fake_offer" |
              "suspicious_message" | "social_engineering" | "other" | "none",
    red_flags: string[],
    explanation: string,
    recommended_actions: string[]
  }
  ```
- Local dev: `npm run dev`, everything on :3000. No CORS needed (same
  origin).

## Left to the builder
Exact JSON-mode retry strategy, Tailwind styling details, exact copy for
error states, request size limits.
