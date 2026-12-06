import { analyzeContent, buildMessages, AnalyzeError, GroqClientLike } from "./groq";

const validResponse = {
  risk_level: "dangerous", confidence: 0.95, category: "phishing_email",
  red_flags: ["urgent language", "mismatched sender domain"],
  explanation: "This looks like a phishing attempt.",
  recommended_actions: ["Do not click any links", "Report to IT"],
};

function fakeClient(responses: string[]): GroqClientLike & { calls: number } {
  const queue = [...responses];
  const client = {
    calls: 0,
    chat: {
      completions: {
        create: async () => {
          client.calls += 1;
          return { choices: [{ message: { content: queue.shift()! } }] };
        },
      },
    },
  };
  return client;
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
