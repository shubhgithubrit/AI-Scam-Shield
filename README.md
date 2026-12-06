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

_Backend and frontend setup instructions are added here as each is built._
