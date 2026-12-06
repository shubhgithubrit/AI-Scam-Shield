# AI Scam Shield

A user pastes suspicious content — an email, a message, a URL, or an
"offer" — into one box, and the app tells them whether it looks like a
scam, why, and what to do about it. A Next.js frontend sends the content
to a Python (FastAPI) backend, which asks Groq's LLM for a structured
risk verdict: risk level, scam category, red flags, an explanation, and
recommended actions.

See `docs/superpowers/specs/2026-12-05-ai-scam-shield-design.md` for the
full design.

## Setup

```bash
cd frontend
npm install
npm run dev
```

Serves the app on http://localhost:3000, including the `/api/analyze` route.
The Groq API key lives in `frontend/.env.local` (`GROQ_API_KEY=...`), which is
gitignored and never committed.

Run tests with `cd frontend && npm test`.
