# AI Scam Shield Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a working "AI Scam Shield" app: a Next.js frontend where a user pastes suspicious content, and a Python FastAPI backend that calls Groq to return a structured risk verdict with explanation and recommended actions.

**Architecture:** Next.js (App Router, TypeScript, Tailwind) talks over HTTP to a FastAPI backend's single `POST /analyze` endpoint. The endpoint builds a scam-analysis prompt, calls Groq's chat completions API in JSON mode, validates the result against a Pydantic schema (retrying once on malformed JSON), and returns it. No live URL fetching, no auth, no persistence.

**Tech Stack:** Python 3.11+, FastAPI, Pydantic v2, `groq` Python SDK, pytest, httpx; Node 18+, Next.js 14+ (App Router), TypeScript, Tailwind CSS, Jest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-05-ai-scam-shield-design.md`

## Global Constraints

- Groq model string: `llama-3.3-70b-versatile`.
- Groq API key lives only in `backend/.env` (`GROQ_API_KEY`), never exposed to the frontend.
- No live fetching/crawling of URLs or pages — analysis reasons over pasted text only.
- No accounts, auth, or persisted scan history in v1.
- CORS: backend allows only `http://localhost:3000` in dev.
- Response schema fields are exactly: `risk_level` (`"safe"|"suspicious"|"dangerous"`), `confidence` (float 0-1), `category` (`"phishing_email"|"fraudulent_website"|"fake_offer"|"suspicious_message"|"social_engineering"|"other"|"none"`), `red_flags` (string[]), `explanation` (string), `recommended_actions` (string[]).

## Review Focus

- Empty or whitespace-only content submitted — should be rejected with a clear validation error, not sent to Groq.
- Very long paste (full email with headers, large page dump) — should be rejected past a size limit with a clear error rather than an opaque backend failure.
- Groq returns malformed JSON, times out, or errors — user should see a friendly "couldn't analyze, try again" message, not a crash or raw stack trace.
- Obviously benign/legitimate content pasted — the model must be capable of returning `"safe"`/`"none"` rather than over-flagging everything (calibration check via a mocked benign-response case).
- Non-English scam content — the system prompt must instruct the model to analyze regardless of input language (constraint noted in the prompt itself; no automated behavioral test, since that needs a live model call).

---

### Task 1: Project scaffolding

**Files:**
- Create: `.gitignore`
- Create: `README.md`

**Interfaces:**
- Produces: repo root with git initialized (already done), top-level `.gitignore` covering both stacks.

- [ ] **Step 1: Write `.gitignore`**

Cover: `backend/.venv/`, `backend/__pycache__/`, `**/__pycache__/`, `backend/.env`, `frontend/node_modules/`, `frontend/.next/`, `frontend/.env.local`, `*.pyc`.

- [ ] **Step 2: Write `README.md`**

Short description of the project (one paragraph from the spec's Intent), and placeholder "Setup" section to be filled in as backend/frontend are scaffolded (Task 4 and Task 6 will append to it).

- [ ] **Step 3: Commit**

```bash
git add .gitignore README.md
git commit -m "chore: project scaffolding"
```

---

### Task 2: Backend models and config

**Files:**
- Create: `backend/app/__init__.py`
- Create: `backend/app/models.py`
- Create: `backend/app/config.py`
- Create: `backend/requirements.txt`
- Test: `backend/tests/test_models.py`
- Test: `backend/tests/test_config.py`

**Interfaces:**
- Produces:
  - `models.py`: `AnalyzeRequest(BaseModel)` with `content: str` (`min_length=1`, `max_length=8000`) and `type: Optional[Literal["email","link","message","offer"]] = None`.
  - `models.py`: `AnalyzeResponse(BaseModel)` with fields exactly as listed in Global Constraints (`risk_level: Literal[...]`, `confidence: float`, `category: Literal[...]`, `red_flags: list[str]`, `explanation: str`, `recommended_actions: list[str]`).
  - `config.py`: `get_groq_api_key() -> str` reads `GROQ_API_KEY` from env (via `python-dotenv` loading `backend/.env`), raises `RuntimeError("GROQ_API_KEY is not set")` if missing/empty.

- [ ] **Step 1: Write failing tests for `AnalyzeRequest`/`AnalyzeResponse` validation**

```python
# backend/tests/test_models.py
import pytest
from pydantic import ValidationError
from app.models import AnalyzeRequest, AnalyzeResponse

def test_analyze_request_rejects_empty_content():
    with pytest.raises(ValidationError):
        AnalyzeRequest(content="")

def test_analyze_request_rejects_too_long_content():
    with pytest.raises(ValidationError):
        AnalyzeRequest(content="a" * 8001)

def test_analyze_request_accepts_valid_content_without_type():
    req = AnalyzeRequest(content="hello")
    assert req.type is None

def test_analyze_response_rejects_invalid_risk_level():
    with pytest.raises(ValidationError):
        AnalyzeResponse(
            risk_level="very_bad", confidence=0.9, category="other",
            red_flags=[], explanation="x", recommended_actions=[],
        )
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `cd backend && pytest tests/test_models.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.models'`

- [ ] **Step 3: Implement `backend/app/models.py`**

Define `AnalyzeRequest` and `AnalyzeResponse` exactly per the Interfaces block above.

- [ ] **Step 4: Run tests, verify they pass**

Run: `cd backend && pytest tests/test_models.py -v`
Expected: PASS (4 passed)

- [ ] **Step 5: Write failing test for config**

```python
# backend/tests/test_config.py
import pytest
from app.config import get_groq_api_key

def test_get_groq_api_key_raises_when_missing(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    with pytest.raises(RuntimeError):
        get_groq_api_key()

def test_get_groq_api_key_returns_value(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-123")
    assert get_groq_api_key() == "test-key-123"
```

- [ ] **Step 6: Run test, verify it fails**

Run: `cd backend && pytest tests/test_config.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.config'`

- [ ] **Step 7: Implement `backend/app/config.py`**

`get_groq_api_key()` loads `.env` via `dotenv.load_dotenv()` (idempotent, safe to call each time) then reads `os.environ["GROQ_API_KEY"]`, raising `RuntimeError("GROQ_API_KEY is not set")` on `KeyError` or empty string.

- [ ] **Step 8: Run tests, verify they pass**

Run: `cd backend && pytest tests/test_config.py -v`
Expected: PASS (2 passed)

- [ ] **Step 9: Write `backend/requirements.txt`**

Pin: `fastapi`, `uvicorn[standard]`, `pydantic>=2`, `groq`, `python-dotenv`, `pytest`, `httpx`.

- [ ] **Step 10: Commit**

```bash
git add backend/app/__init__.py backend/app/models.py backend/app/config.py backend/requirements.txt backend/tests/test_models.py backend/tests/test_config.py
git commit -m "feat(backend): request/response models and config loader"
```

---

### Task 3: Groq analysis service

**Files:**
- Create: `backend/app/groq_client.py`
- Test: `backend/tests/test_groq_client.py`

**Interfaces:**
- Consumes: `AnalyzeRequest`, `AnalyzeResponse` from `app.models` (Task 2).
- Produces:
  - `build_messages(content: str, type_hint: str | None) -> list[dict]` — returns the `messages` list for Groq's chat completion, system message instructs: JSON-only output matching the exact schema, calibrate risk honestly (benign content → `"safe"`/`"none"`), analyze regardless of input language.
  - `class AnalyzeError(Exception)` — raised when Groq's output can't be validated after retry, or the API call itself fails.
  - `analyze_content(content: str, type_hint: str | None, client) -> AnalyzeResponse` — `client` is a Groq SDK client instance (injected, so tests pass a fake). Calls `client.chat.completions.create(model="llama-3.3-70b-versatile", messages=build_messages(...), response_format={"type": "json_object"})`, parses `.choices[0].message.content` with `json.loads` then `AnalyzeResponse.model_validate`. On `json.JSONDecodeError` or `ValidationError`, retries the call once with an added "your last response was invalid JSON matching the schema, fix it" message; if that also fails, raises `AnalyzeError`. On any exception from `client.chat.completions.create` itself, raises `AnalyzeError` (no retry for transport errors).

- [ ] **Step 1: Write failing tests using a fake Groq client**

```python
# backend/tests/test_groq_client.py
import json
import pytest
from app.groq_client import analyze_content, build_messages, AnalyzeError

VALID_RESPONSE = {
    "risk_level": "dangerous", "confidence": 0.95, "category": "phishing_email",
    "red_flags": ["urgent language", "mismatched sender domain"],
    "explanation": "This looks like a phishing attempt.",
    "recommended_actions": ["Do not click any links", "Report to IT"],
}

class FakeChoice:
    def __init__(self, content): self.message = type("M", (), {"content": content})

class FakeCompletion:
    def __init__(self, content): self.choices = [FakeChoice(content)]

class FakeClient:
    def __init__(self, responses):
        self._responses = list(responses)
        self.calls = 0
    @property
    def chat(self):
        outer = self
        class Chat:
            class completions:
                @staticmethod
                def create(**kwargs):
                    outer.calls += 1
                    return FakeCompletion(outer._responses.pop(0))
        return Chat()

def test_build_messages_mentions_json_schema_and_language():
    messages = build_messages("some text", None)
    joined = " ".join(m["content"] for m in messages)
    assert "risk_level" in joined
    assert "language" in joined.lower()

def test_analyze_content_returns_valid_response_on_first_try():
    client = FakeClient([json.dumps(VALID_RESPONSE)])
    result = analyze_content("suspicious email text", "email", client)
    assert result.risk_level == "dangerous"
    assert client.calls == 1

def test_analyze_content_retries_once_on_malformed_json_then_succeeds():
    client = FakeClient(["not json", json.dumps(VALID_RESPONSE)])
    result = analyze_content("text", None, client)
    assert result.risk_level == "dangerous"
    assert client.calls == 2

def test_analyze_content_raises_after_two_failed_attempts():
    client = FakeClient(["not json", "still not json"])
    with pytest.raises(AnalyzeError):
        analyze_content("text", None, client)

def test_analyze_content_recognizes_benign_content():
    benign = {**VALID_RESPONSE, "risk_level": "safe", "category": "none", "red_flags": []}
    client = FakeClient([json.dumps(benign)])
    result = analyze_content("Hey, lunch at noon?", "message", client)
    assert result.risk_level == "safe"
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `cd backend && pytest tests/test_groq_client.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.groq_client'`

- [ ] **Step 3: Implement `backend/app/groq_client.py`**

Implement `build_messages`, `AnalyzeError`, and `analyze_content` exactly per the Interfaces block above.

- [ ] **Step 4: Run tests, verify they pass**

Run: `cd backend && pytest tests/test_groq_client.py -v`
Expected: PASS (5 passed)

- [ ] **Step 5: Commit**

```bash
git add backend/app/groq_client.py backend/tests/test_groq_client.py
git commit -m "feat(backend): groq analysis service with schema validation and retry"
```

---

### Task 4: FastAPI app and /analyze endpoint

**Files:**
- Create: `backend/app/main.py`
- Test: `backend/tests/test_main.py`
- Modify: `README.md` (append backend run instructions)

**Interfaces:**
- Consumes: `AnalyzeRequest`/`AnalyzeResponse` (Task 2), `analyze_content`/`AnalyzeError` (Task 3), `get_groq_api_key` (Task 2).
- Produces: `app` (FastAPI instance) in `backend/app/main.py`, exposing `POST /analyze`. Builds a real `groq.Groq(api_key=get_groq_api_key())` client at request time (not import time, so tests can monkeypatch `app.main.analyze_content`). On `AnalyzeError`, returns HTTP 502 with `{"detail": "Could not analyze this content. Please try again."}`.

- [ ] **Step 1: Write failing endpoint tests with `analyze_content` monkeypatched**

```python
# backend/tests/test_main.py
import pytest
from fastapi.testclient import TestClient
from app.main import app
import app.main as main_module
from app.models import AnalyzeResponse
from app.groq_client import AnalyzeError

client = TestClient(app)

def test_analyze_rejects_empty_content():
    resp = client.post("/analyze", json={"content": ""})
    assert resp.status_code == 422

def test_analyze_returns_result_on_success(monkeypatch):
    fake_result = AnalyzeResponse(
        risk_level="suspicious", confidence=0.6, category="fake_offer",
        red_flags=["too good to be true"], explanation="x", recommended_actions=["y"],
    )
    monkeypatch.setattr(main_module, "analyze_content", lambda content, type_hint, client: fake_result)
    resp = client.post("/analyze", json={"content": "win a free prize now", "type": "offer"})
    assert resp.status_code == 200
    assert resp.json()["risk_level"] == "suspicious"

def test_analyze_returns_502_on_analyze_error(monkeypatch):
    def raise_error(content, type_hint, client):
        raise AnalyzeError("groq failed")
    monkeypatch.setattr(main_module, "analyze_content", raise_error)
    resp = client.post("/analyze", json={"content": "some text"})
    assert resp.status_code == 502
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `cd backend && pytest tests/test_main.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.main'`

- [ ] **Step 3: Implement `backend/app/main.py`**

FastAPI app with `CORSMiddleware` (`allow_origins=["http://localhost:3000"]`), `POST /analyze` handler: builds `groq.Groq(api_key=get_groq_api_key())`, calls `analyze_content(body.content, body.type, groq_client)`, catches `AnalyzeError` → `HTTPException(502, detail="Could not analyze this content. Please try again.")`.

- [ ] **Step 4: Run tests, verify they pass**

Run: `cd backend && pytest tests/test_main.py -v`
Expected: PASS (3 passed)

- [ ] **Step 5: Append backend run instructions to `README.md`**

Include: create venv, `pip install -r backend/requirements.txt`, `uvicorn app.main:app --reload --port 8000` (run from `backend/`).

- [ ] **Step 6: Commit**

```bash
git add backend/app/main.py backend/tests/test_main.py README.md
git commit -m "feat(backend): wire FastAPI app and /analyze endpoint"
```

---

### Task 5: Frontend scaffold, types, and risk display util

**Files:**
- Create: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/next.config.js`, `frontend/tailwind.config.ts`, `frontend/postcss.config.js`
- Create: `frontend/app/layout.tsx`, `frontend/app/globals.css`
- Create: `frontend/lib/types.ts`
- Create: `frontend/lib/riskDisplay.ts`
- Test: `frontend/lib/riskDisplay.test.ts`
- Create: `frontend/jest.config.ts`, `frontend/jest.setup.ts`

**Interfaces:**
- Produces:
  - `types.ts`: `RiskLevel = "safe" | "suspicious" | "dangerous"`; `ScamCategory = "phishing_email" | "fraudulent_website" | "fake_offer" | "suspicious_message" | "social_engineering" | "other" | "none"`; `AnalyzeRequest { content: string; type?: "email" | "link" | "message" | "offer" }`; `AnalyzeResponse { risk_level: RiskLevel; confidence: number; category: ScamCategory; red_flags: string[]; explanation: string; recommended_actions: string[] }`.
  - `riskDisplay.ts`: `riskBadge(level: RiskLevel): { label: string; colorClass: string }` — `"safe" → {label: "Safe", colorClass: "bg-green-600"}`, `"suspicious" → {label: "Suspicious", colorClass: "bg-amber-500"}`, `"dangerous" → {label: "Dangerous", colorClass: "bg-red-600"}`.

- [ ] **Step 1: Scaffold Next.js app**

Run: `npx create-next-app@latest frontend --typescript --tailwind --app --no-eslint --src-dir=false --import-alias "@/*"` (answer prompts non-interactively where possible); then add `jest`, `jest-environment-jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `ts-node` as devDependencies and a `test` script (`"test": "jest"`) in `package.json`.

- [ ] **Step 2: Write failing test for `riskBadge`**

```typescript
// frontend/lib/riskDisplay.test.ts
import { riskBadge } from "./riskDisplay";

test("safe maps to green badge", () => {
  expect(riskBadge("safe")).toEqual({ label: "Safe", colorClass: "bg-green-600" });
});

test("suspicious maps to amber badge", () => {
  expect(riskBadge("suspicious")).toEqual({ label: "Suspicious", colorClass: "bg-amber-500" });
});

test("dangerous maps to red badge", () => {
  expect(riskBadge("dangerous")).toEqual({ label: "Dangerous", colorClass: "bg-red-600" });
});
```

- [ ] **Step 3: Run test, verify it fails**

Run: `cd frontend && npm test -- riskDisplay`
Expected: FAIL, `Cannot find module './riskDisplay'`

- [ ] **Step 4: Implement `frontend/lib/types.ts` and `frontend/lib/riskDisplay.ts`**

Per the Interfaces block above.

- [ ] **Step 5: Run test, verify it passes**

Run: `cd frontend && npm test -- riskDisplay`
Expected: PASS (3 passed)

- [ ] **Step 6: Commit**

```bash
git add frontend/
git commit -m "feat(frontend): scaffold next.js app, shared types, risk badge util"
```

---

### Task 6: API client

**Files:**
- Create: `frontend/lib/api.ts`
- Test: `frontend/lib/api.test.ts`
- Create: `frontend/.env.local` (not committed — in `.gitignore`)

**Interfaces:**
- Consumes: `AnalyzeRequest`, `AnalyzeResponse` from `lib/types.ts` (Task 5).
- Produces:
  - `class ApiError extends Error`
  - `analyzeContent(req: AnalyzeRequest): Promise<AnalyzeResponse>` — reads base URL from `process.env.NEXT_PUBLIC_API_BASE_URL` (fallback `"http://localhost:8000"`), `fetch(`${base}/analyze`, { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(req) })`. On non-OK response, throws `ApiError` with the server's `detail` message (or a generic fallback if parsing the error body fails). On network failure (`fetch` throws), throws `ApiError("Could not reach the server. Please try again.")`.

- [ ] **Step 1: Write failing tests with mocked global `fetch`**

```typescript
// frontend/lib/api.test.ts
import { analyzeContent, ApiError } from "./api";

const okResponse = {
  risk_level: "safe", confidence: 0.9, category: "none",
  red_flags: [], explanation: "looks fine", recommended_actions: [],
};

beforeEach(() => {
  global.fetch = jest.fn();
});

test("returns parsed response on success", async () => {
  (global.fetch as jest.Mock).mockResolvedValue({
    ok: true, json: async () => okResponse,
  });
  const result = await analyzeContent({ content: "hello" });
  expect(result.risk_level).toBe("safe");
});

test("throws ApiError with server detail on non-ok response", async () => {
  (global.fetch as jest.Mock).mockResolvedValue({
    ok: false, json: async () => ({ detail: "bad request" }),
  });
  await expect(analyzeContent({ content: "x" })).rejects.toThrow(ApiError);
});

test("throws ApiError when fetch itself rejects", async () => {
  (global.fetch as jest.Mock).mockRejectedValue(new Error("network down"));
  await expect(analyzeContent({ content: "x" })).rejects.toThrow("Could not reach the server");
});
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `cd frontend && npm test -- api.test`
Expected: FAIL, `Cannot find module './api'`

- [ ] **Step 3: Implement `frontend/lib/api.ts`**

Per the Interfaces block above.

- [ ] **Step 4: Run tests, verify they pass**

Run: `cd frontend && npm test -- api.test`
Expected: PASS (3 passed)

- [ ] **Step 5: Create `frontend/.env.local`**

`NEXT_PUBLIC_API_BASE_URL=http://localhost:8000`

- [ ] **Step 6: Commit**

```bash
git add frontend/lib/api.ts frontend/lib/api.test.ts
git commit -m "feat(frontend): api client for /analyze with error handling"
```

---

### Task 7: ScanForm component

**Files:**
- Create: `frontend/components/ScanForm.tsx`
- Test: `frontend/components/ScanForm.test.tsx`

**Interfaces:**
- Consumes: `AnalyzeRequest["type"]` from `lib/types.ts`.
- Produces: `ScanForm({ onSubmit, loading }: { onSubmit: (content: string, type?: "email"|"link"|"message"|"offer") => void; loading: boolean })` — a textarea (`placeholder="Paste an email, message, link, or offer..."`), four type-hint chip buttons (Email/Link/Message/Offer) that toggle selection, and a submit button disabled when the textarea is empty/whitespace-only or `loading` is true. Submit calls `onSubmit(trimmedContent, selectedType)`.

- [ ] **Step 1: Write failing component tests**

```tsx
// frontend/components/ScanForm.test.tsx
import { render, screen, fireEvent } from "@testing-library/react";
import { ScanForm } from "./ScanForm";

test("submit button is disabled when textarea is empty", () => {
  render(<ScanForm onSubmit={jest.fn()} loading={false} />);
  expect(screen.getByRole("button", { name: /scan/i })).toBeDisabled();
});

test("calls onSubmit with content and selected type", () => {
  const onSubmit = jest.fn();
  render(<ScanForm onSubmit={onSubmit} loading={false} />);
  fireEvent.change(screen.getByPlaceholderText(/paste an email/i), { target: { value: "suspicious text" } });
  fireEvent.click(screen.getByRole("button", { name: /email/i }));
  fireEvent.click(screen.getByRole("button", { name: /scan/i }));
  expect(onSubmit).toHaveBeenCalledWith("suspicious text", "email");
});

test("submit button disabled while loading", () => {
  render(<ScanForm onSubmit={jest.fn()} loading={true} />);
  expect(screen.getByRole("button", { name: /scan/i })).toBeDisabled();
});
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `cd frontend && npm test -- ScanForm`
Expected: FAIL, `Cannot find module './ScanForm'`

- [ ] **Step 3: Implement `frontend/components/ScanForm.tsx`**

Per the Interfaces block above; client component (`"use client"`).

- [ ] **Step 4: Run tests, verify they pass**

Run: `cd frontend && npm test -- ScanForm`
Expected: PASS (3 passed)

- [ ] **Step 5: Commit**

```bash
git add frontend/components/ScanForm.tsx frontend/components/ScanForm.test.tsx
git commit -m "feat(frontend): ScanForm component"
```

---

### Task 8: ResultCard component and page wiring

**Files:**
- Create: `frontend/components/ResultCard.tsx`
- Test: `frontend/components/ResultCard.test.tsx`
- Create: `frontend/app/page.tsx`
- Modify: `README.md` (append frontend run instructions)

**Interfaces:**
- Consumes: `AnalyzeResponse` (Task 5), `riskBadge` (Task 5), `analyzeContent`/`ApiError` (Task 6), `ScanForm` (Task 7).
- Produces: `ResultCard({ result }: { result: AnalyzeResponse })` rendering the risk badge (via `riskBadge`), category, explanation, a bulleted red-flags list, and a bulleted recommended-actions list. `page.tsx`: client component holding `result: AnalyzeResponse | null`, `error: string | null`, `loading: boolean` state; renders `ScanForm`, then `ResultCard` on success or an error banner (`error`) on failure; `handleSubmit` calls `analyzeContent`, catching `ApiError` into `error`.

- [ ] **Step 1: Write failing test for `ResultCard`**

```tsx
// frontend/components/ResultCard.test.tsx
import { render, screen } from "@testing-library/react";
import { ResultCard } from "./ResultCard";

test("renders risk label, flags, and actions", () => {
  render(<ResultCard result={{
    risk_level: "dangerous", confidence: 0.95, category: "phishing_email",
    red_flags: ["urgent language"], explanation: "Looks like phishing.",
    recommended_actions: ["Do not click links"],
  }} />);
  expect(screen.getByText("Dangerous")).toBeInTheDocument();
  expect(screen.getByText("urgent language")).toBeInTheDocument();
  expect(screen.getByText("Do not click links")).toBeInTheDocument();
  expect(screen.getByText("Looks like phishing.")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `cd frontend && npm test -- ResultCard`
Expected: FAIL, `Cannot find module './ResultCard'`

- [ ] **Step 3: Implement `frontend/components/ResultCard.tsx`**

Per the Interfaces block above.

- [ ] **Step 4: Run test, verify it passes**

Run: `cd frontend && npm test -- ResultCard`
Expected: PASS (1 passed)

- [ ] **Step 5: Implement `frontend/app/page.tsx`**

Wire `ScanForm` + `ResultCard`/error banner + `analyzeContent` per the Interfaces block above. No automated test for this page (thin wiring); covered by Task 9's manual verification.

- [ ] **Step 6: Append frontend run instructions to `README.md`**

Include: `cd frontend`, `npm install`, `npm run dev` (serves on :3000).

- [ ] **Step 7: Commit**

```bash
git add frontend/components/ResultCard.tsx frontend/components/ResultCard.test.tsx frontend/app/page.tsx README.md
git commit -m "feat(frontend): ResultCard and page wiring"
```

---

### Task 9: End-to-end verification

**Files:** none (verification only)

**Interfaces:** none

- [ ] **Step 1: Run full backend test suite**

Run: `cd backend && pytest -v`
Expected: all tests PASS

- [ ] **Step 2: Run full frontend test suite**

Run: `cd frontend && npm test`
Expected: all tests PASS

- [ ] **Step 3: Start backend**

Run: `cd backend && uvicorn app.main:app --reload --port 8000`
Expected: server starts without raising `RuntimeError` (confirms `GROQ_API_KEY` loaded from `.env`)

- [ ] **Step 4: Start frontend**

Run: `cd frontend && npm run dev`
Expected: server starts on :3000

- [ ] **Step 5: Manually verify in a browser**

Paste a clearly suspicious example (e.g. a fake "verify your account now or it will be suspended" email with a lookalike link) and confirm a "Dangerous"/"Suspicious" result with sensible red flags and actions appears. Then paste an obviously benign message (e.g. "Hey, are we still on for lunch tomorrow?") and confirm it returns "Safe". Then stop the backend and confirm the frontend shows the friendly error banner instead of crashing.

- [ ] **Step 6: Commit any fixes found during manual verification**

```bash
git add -A
git commit -m "fix: address issues found in end-to-end verification"
```
