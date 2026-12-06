# AI Scam Shield Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a working "AI Scam Shield" app: a single Next.js app where a user pastes suspicious content, and a server-side API route calls Groq to return a structured risk verdict with explanation and recommended actions.

**Architecture:** One Next.js app (App Router, TypeScript, Tailwind). The browser posts to `app/api/analyze/route.ts`, which builds a scam-analysis prompt, calls Groq's chat completions API in JSON mode, validates the result against a Zod schema (retrying once on malformed JSON), and returns it. The Groq key lives only in `.env.local`, read server-side. No live URL fetching, no auth, no persistence.

**Tech Stack:** Node 18+, Next.js 14+ (App Router), TypeScript, Tailwind CSS, Zod, `groq-sdk`, Jest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-05-ai-scam-shield-design.md`

## Global Constraints

- Groq model string: `llama-3.3-70b-versatile`.
- Groq API key lives only in `frontend/.env.local` (`GROQ_API_KEY`), read only by server-side code (API route), never sent to the browser.
- No live fetching/crawling of URLs or pages — analysis reasons over pasted text only.
- No accounts, auth, or persisted scan history in v1.
- Response schema fields are exactly: `risk_level` (`"safe"|"suspicious"|"dangerous"`), `confidence` (number 0-1), `category` (`"phishing_email"|"fraudulent_website"|"fake_offer"|"suspicious_message"|"social_engineering"|"other"|"none"`), `red_flags` (string[]), `explanation` (string), `recommended_actions` (string[]).
- Request schema fields are exactly: `content` (string, 1-8000 chars), `type` (optional `"email"|"link"|"message"|"offer"`).

## Review Focus

- Empty or whitespace-only content submitted — should be rejected with a clear validation error, not sent to Groq.
- Very long paste (full email with headers, large page dump) — should be rejected past the 8000-char limit with a clear error rather than an opaque failure.
- Groq returns malformed JSON, times out, or errors — user should see a friendly "couldn't analyze, try again" message, not a crash or raw stack trace.
- Obviously benign/legitimate content pasted — the model must be capable of returning `"safe"`/`"none"` rather than over-flagging everything (calibration check via a mocked benign-response case).
- Non-English scam content — the system prompt must instruct the model to analyze regardless of input language (constraint noted in the prompt itself; no automated behavioral test, since that needs a live model call).

---

### Task 1: Project scaffolding — COMPLETE

(`.gitignore`, `README.md`, git repo initialized. See ledger.)

---

### Task 2: Next.js scaffold, shared schema, and risk display util

**Files:**
- Create: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/next.config.js`, `frontend/tailwind.config.ts`, `frontend/postcss.config.js`
- Create: `frontend/app/layout.tsx`, `frontend/app/globals.css`
- Create: `frontend/lib/types.ts`
- Create: `frontend/lib/riskDisplay.ts`
- Test: `frontend/lib/riskDisplay.test.ts`
- Create: `frontend/jest.config.ts`, `frontend/jest.setup.ts`

**Interfaces:**
- Produces (`lib/types.ts`, using `zod`):
  - `RiskLevel = z.enum(["safe", "suspicious", "dangerous"])`
  - `ScamCategory = z.enum(["phishing_email", "fraudulent_website", "fake_offer", "suspicious_message", "social_engineering", "other", "none"])`
  - `AnalyzeRequestSchema = z.object({ content: z.string().min(1).max(8000), type: z.enum(["email","link","message","offer"]).optional() })`, `type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>`
  - `AnalyzeResponseSchema = z.object({ risk_level: RiskLevel, confidence: z.number().min(0).max(1), category: ScamCategory, red_flags: z.array(z.string()), explanation: z.string(), recommended_actions: z.array(z.string()) })`, `type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>`
- Produces (`lib/riskDisplay.ts`): `riskBadge(level: RiskLevel): { label: string; colorClass: string }` — `"safe" → {label: "Safe", colorClass: "bg-green-600"}`, `"suspicious" → {label: "Suspicious", colorClass: "bg-amber-500"}`, `"dangerous" → {label: "Dangerous", colorClass: "bg-red-600"}`.

- [ ] **Step 1: Scaffold Next.js app**

Run (from repo root): `npx create-next-app@latest frontend --typescript --tailwind --app --no-eslint --src-dir=false --import-alias "@/*"`. Then `cd frontend && npm install zod groq-sdk` and `npm install -D jest jest-environment-jsdom @testing-library/react @testing-library/jest-dom @types/jest ts-node`. Add `"test": "jest"` to `package.json` scripts. Create minimal `jest.config.ts` (Next.js's `next/jest` transform, `testEnvironment: "jsdom"` default, `setupFilesAfterEach`/`setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"]`) and `jest.setup.ts` (`import "@testing-library/jest-dom"`).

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
git commit -m "feat(frontend): scaffold next.js app, shared schema, risk badge util"
```

---

### Task 3: Groq analysis service

**Files:**
- Create: `frontend/lib/groq.ts`
- Test: `frontend/lib/groq.test.ts`

**Interfaces:**
- Consumes: `AnalyzeResponseSchema`, `AnalyzeResponse` from `lib/types.ts` (Task 2).
- Produces:
  - `buildMessages(content: string, typeHint?: string): { role: "system" | "user"; content: string }[]` — system message instructs: JSON-only output matching the exact schema, calibrate risk honestly (benign content → `"safe"`/`"none"`), analyze regardless of input language.
  - `class AnalyzeError extends Error {}` — thrown when Groq's output can't be validated after one retry, or the API call itself fails.
  - `type GroqClientLike = { chat: { completions: { create: (args: Record<string, unknown>) => Promise<{ choices: { message: { content: string | null } }[] }> } } }`
  - `analyzeContent(content: string, typeHint: string | undefined, client: GroqClientLike): Promise<AnalyzeResponse>` — calls `client.chat.completions.create({ model: "llama-3.3-70b-versatile", messages: buildMessages(content, typeHint), response_format: { type: "json_object" } })`, parses `choices[0].message.content` with `JSON.parse` then `AnalyzeResponseSchema.parse`. On parse/validation failure, retries the call once with an added "your last response was invalid JSON matching the schema, fix it" message; if that also fails, throws `AnalyzeError`. On any exception from `client.chat.completions.create` itself, throws `AnalyzeError` immediately (no retry for transport errors).

- [ ] **Step 1: Write failing tests using a fake Groq client**

```typescript
// frontend/lib/groq.test.ts
import { analyzeContent, buildMessages, AnalyzeError, GroqClientLike } from "./groq";

const validResponse = {
  risk_level: "dangerous", confidence: 0.95, category: "phishing_email",
  red_flags: ["urgent language", "mismatched sender domain"],
  explanation: "This looks like a phishing attempt.",
  recommended_actions: ["Do not click any links", "Report to IT"],
};

function fakeClient(responses: string[]): GroqClientLike & { calls: number } {
  const queue = [...responses];
  return {
    calls: 0,
    chat: {
      completions: {
        create: async function (this: any) {
          this.calls = (this.calls ?? 0) + 1;
          return { choices: [{ message: { content: queue.shift()! } }] };
        },
      },
    },
  } as any;
}

test("build messages mentions json schema and language", () => {
  const messages = buildMessages("some text", undefined);
  const joined = messages.map((m) => m.content).join(" ");
  expect(joined).toContain("risk_level");
  expect(joined.toLowerCase()).toContain("language");
});

test("returns valid response on first try", async () => {
  const client = fakeClient([JSON.stringify(validResponse)]);
  const result = await analyzeContent("suspicious email text", "email", client);
  expect(result.risk_level).toBe("dangerous");
  expect(client.calls).toBe(1);
});

test("retries once on malformed json then succeeds", async () => {
  const client = fakeClient(["not json", JSON.stringify(validResponse)]);
  const result = await analyzeContent("text", undefined, client);
  expect(result.risk_level).toBe("dangerous");
  expect(client.calls).toBe(2);
});

test("throws AnalyzeError after two failed attempts", async () => {
  const client = fakeClient(["not json", "still not json"]);
  await expect(analyzeContent("text", undefined, client)).rejects.toThrow(AnalyzeError);
});

test("recognizes benign content", async () => {
  const benign = { ...validResponse, risk_level: "safe", category: "none", red_flags: [] };
  const client = fakeClient([JSON.stringify(benign)]);
  const result = await analyzeContent("Hey, lunch at noon?", "message", client);
  expect(result.risk_level).toBe("safe");
});
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `cd frontend && npm test -- groq.test`
Expected: FAIL, `Cannot find module './groq'`

- [ ] **Step 3: Implement `frontend/lib/groq.ts`**

Implement `buildMessages`, `AnalyzeError`, `GroqClientLike`, and `analyzeContent` exactly per the Interfaces block above.

- [ ] **Step 4: Run tests, verify they pass**

Run: `cd frontend && npm test -- groq.test`
Expected: PASS (5 passed)

- [ ] **Step 5: Commit**

```bash
git add frontend/lib/groq.ts frontend/lib/groq.test.ts
git commit -m "feat: groq analysis service with schema validation and retry"
```

---

### Task 4: API route handler

**Files:**
- Modify: `frontend/lib/groq.ts` (add `getGroqClient`)
- Create: `frontend/app/api/analyze/route.ts`
- Test: `frontend/app/api/analyze/route.test.ts`
- Create: `frontend/.env.local` (not committed — already in `.gitignore`)
- Modify: `README.md` (append run instructions)

**Interfaces:**
- Consumes: `AnalyzeRequestSchema`, `AnalyzeResponse` (Task 2), `analyzeContent`, `AnalyzeError` (Task 3).
- Produces:
  - `getGroqClient(): Groq` in `lib/groq.ts` — real `groq-sdk` client built from `process.env.GROQ_API_KEY`; throws `Error("GROQ_API_KEY is not set")` if missing/empty.
  - `POST(request: Request): Promise<Response>` in `app/api/analyze/route.ts` — parses JSON body, validates with `AnalyzeRequestSchema.safeParse`; on failure returns `Response` status 400 with `{ error: "Invalid request" }`; on success calls `analyzeContent(data.content, data.type, getGroqClient())`; on `AnalyzeError` returns status 502 with `{ error: "Could not analyze this content. Please try again." }`; on success returns status 200 with the `AnalyzeResponse` JSON.

- [ ] **Step 1: Write failing tests, mocking `lib/groq`**

```typescript
// frontend/app/api/analyze/route.test.ts
/** @jest-environment node */
import { POST } from "./route";
import * as groqLib from "@/lib/groq";

jest.mock("@/lib/groq", () => ({
  ...jest.requireActual("@/lib/groq"),
  analyzeContent: jest.fn(),
  getGroqClient: jest.fn(() => ({})),
}));

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/analyze", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

test("rejects empty content with 400", async () => {
  const res = await POST(makeRequest({ content: "" }));
  expect(res.status).toBe(400);
});

test("returns result on success", async () => {
  const fakeResult = {
    risk_level: "suspicious", confidence: 0.6, category: "fake_offer",
    red_flags: ["too good to be true"], explanation: "x", recommended_actions: ["y"],
  };
  (groqLib.analyzeContent as jest.Mock).mockResolvedValue(fakeResult);
  const res = await POST(makeRequest({ content: "win a free prize now", type: "offer" }));
  expect(res.status).toBe(200);
  const json = await res.json();
  expect(json.risk_level).toBe("suspicious");
});

test("returns 502 on AnalyzeError", async () => {
  (groqLib.analyzeContent as jest.Mock).mockRejectedValue(new groqLib.AnalyzeError("groq failed"));
  const res = await POST(makeRequest({ content: "some text" }));
  expect(res.status).toBe(502);
});
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `cd frontend && npm test -- route.test`
Expected: FAIL, `Cannot find module './route'`

- [ ] **Step 3: Implement `getGroqClient` in `lib/groq.ts` and the route handler in `app/api/analyze/route.ts`**

Per the Interfaces block above.

- [ ] **Step 4: Run tests, verify they pass**

Run: `cd frontend && npm test -- route.test`
Expected: PASS (3 passed)

- [ ] **Step 5: Create `frontend/.env.local`**

`GROQ_API_KEY=<the key already provided>`

- [ ] **Step 6: Append run instructions to `README.md`**

Include: `cd frontend`, `npm install`, `npm run dev` (serves on :3000, API route included).

- [ ] **Step 7: Commit**

```bash
git add frontend/lib/groq.ts frontend/app/api/analyze/route.ts frontend/app/api/analyze/route.test.ts README.md
git commit -m "feat: wire /api/analyze route handler"
```
(`.env.local` is gitignored and stays local.)

---

### Task 5: Client-side API wrapper

**Files:**
- Create: `frontend/lib/api.ts`
- Test: `frontend/lib/api.test.ts`

**Interfaces:**
- Consumes: `AnalyzeRequest`, `AnalyzeResponse` from `lib/types.ts` (Task 2).
- Produces:
  - `class ApiError extends Error`
  - `scanContent(req: AnalyzeRequest): Promise<AnalyzeResponse>` — `fetch("/api/analyze", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(req) })` (relative URL — same origin, no base URL needed). On non-OK response, throws `ApiError` with the server's `error` message (or a generic fallback if parsing the error body fails). On network failure (`fetch` throws), throws `ApiError("Could not reach the server. Please try again.")`.

- [ ] **Step 1: Write failing tests with mocked global `fetch`**

```typescript
// frontend/lib/api.test.ts
import { scanContent, ApiError } from "./api";

const okResponse = {
  risk_level: "safe", confidence: 0.9, category: "none",
  red_flags: [], explanation: "looks fine", recommended_actions: [],
};

beforeEach(() => {
  global.fetch = jest.fn();
});

test("returns parsed response on success", async () => {
  (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => okResponse });
  const result = await scanContent({ content: "hello" });
  expect(result.risk_level).toBe("safe");
});

test("throws ApiError with server message on non-ok response", async () => {
  (global.fetch as jest.Mock).mockResolvedValue({ ok: false, json: async () => ({ error: "bad request" }) });
  await expect(scanContent({ content: "x" })).rejects.toThrow(ApiError);
});

test("throws ApiError when fetch itself rejects", async () => {
  (global.fetch as jest.Mock).mockRejectedValue(new Error("network down"));
  await expect(scanContent({ content: "x" })).rejects.toThrow("Could not reach the server");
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

- [ ] **Step 5: Commit**

```bash
git add frontend/lib/api.ts frontend/lib/api.test.ts
git commit -m "feat(frontend): client-side api wrapper for /api/analyze"
```

---

### Task 6: ScanForm component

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

### Task 7: ResultCard component and page wiring

**Files:**
- Create: `frontend/components/ResultCard.tsx`
- Test: `frontend/components/ResultCard.test.tsx`
- Create: `frontend/app/page.tsx`

**Interfaces:**
- Consumes: `AnalyzeResponse` (Task 2), `riskBadge` (Task 2), `scanContent`/`ApiError` (Task 5), `ScanForm` (Task 6).
- Produces: `ResultCard({ result }: { result: AnalyzeResponse })` rendering the risk badge (via `riskBadge`), category, explanation, a bulleted red-flags list, and a bulleted recommended-actions list. `page.tsx`: client component holding `result: AnalyzeResponse | null`, `error: string | null`, `loading: boolean` state; renders `ScanForm`, then `ResultCard` on success or an error banner (`error`) on failure; `handleSubmit` calls `scanContent`, catching `ApiError` into `error`.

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

Wire `ScanForm` + `ResultCard`/error banner + `scanContent` per the Interfaces block above. No automated test for this page (thin wiring); covered by Task 8's manual verification.

- [ ] **Step 6: Commit**

```bash
git add frontend/components/ResultCard.tsx frontend/components/ResultCard.test.tsx frontend/app/page.tsx
git commit -m "feat(frontend): ResultCard and page wiring"
```

---

### Task 8: End-to-end verification

**Files:** none (verification only)

**Interfaces:** none

- [ ] **Step 1: Run full frontend test suite**

Run: `cd frontend && npm test`
Expected: all tests PASS

- [ ] **Step 2: Start the app**

Run: `cd frontend && npm run dev`
Expected: server starts on :3000 without errors

- [ ] **Step 3: Manually verify in a browser**

Paste a clearly suspicious example (e.g. a fake "verify your account now or it will be suspended" email with a lookalike link) and confirm a "Dangerous"/"Suspicious" result with sensible red flags and actions appears. Then paste an obviously benign message (e.g. "Hey, are we still on for lunch tomorrow?") and confirm it returns "Safe". Then temporarily rename `.env.local`'s key to something invalid and confirm the friendly error banner appears instead of a crash (restore the key afterward).

- [ ] **Step 4: Commit any fixes found during manual verification**

```bash
git add -A
git commit -m "fix: address issues found in end-to-end verification"
```
