import type { AnalyzeRequest, AnalyzeResponse } from "./types";

export class ApiError extends Error {}

export async function scanContent(req: AnalyzeRequest): Promise<AnalyzeResponse> {
  let response: Response;
  try {
    response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
  } catch {
    throw new ApiError("Could not reach the server. Please try again.");
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(body?.error ?? "Something went wrong. Please try again.");
  }

  return (await response.json()) as AnalyzeResponse;
}
