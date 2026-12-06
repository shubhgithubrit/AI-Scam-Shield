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
