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
