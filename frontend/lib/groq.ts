import Groq from "groq-sdk";
import { AnalyzeResponseSchema, type AnalyzeResponse } from "./types";

export class AnalyzeError extends Error {}

export function getGroqClient(): Groq {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not set");
  }
  return new Groq({ apiKey });
}

export type GroqMessage = { role: "system" | "user"; content: string };

export type GroqClientLike = {
  chat: {
    completions: {
      create(args: Record<string, unknown>): Promise<{
        choices: { message: { content: string | null } }[];
      }>;
    };
  };
};

const SYSTEM_PROMPT = `You are a scam-detection assistant. Given pasted content (an email, a message, a URL, or an offer), decide how risky it is.

Respond with ONLY a JSON object matching exactly this shape, no extra text:
{
  "risk_level": "safe" | "suspicious" | "dangerous",
  "confidence": number between 0 and 1,
  "category": "phishing_email" | "fraudulent_website" | "fake_offer" | "suspicious_message" | "social_engineering" | "other" | "none",
  "red_flags": string[],
  "explanation": string,
  "recommended_actions": string[]
}

Calibrate honestly: ordinary, benign content must get "risk_level": "safe" and "category": "none" with an empty red_flags list. Do not flag everything as dangerous.
Analyze the content regardless of what language it is written in, and explain in English.`;

export function buildMessages(content: string, typeHint: string | undefined): GroqMessage[] {
  const hint = typeHint ? `The user says this is a: ${typeHint}.` : "";
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: `${hint}\n\nContent to analyze:\n${content}`.trim() },
  ];
}

async function callAndParse(
  client: GroqClientLike,
  messages: GroqMessage[],
): Promise<AnalyzeResponse> {
  const completion = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages,
    response_format: { type: "json_object" },
  });
  const raw = completion.choices[0]?.message.content ?? "";
  const parsed = JSON.parse(raw);
  return AnalyzeResponseSchema.parse(parsed);
}

export async function analyzeContent(
  content: string,
  typeHint: string | undefined,
  client: GroqClientLike,
): Promise<AnalyzeResponse> {
  const messages = buildMessages(content, typeHint);

  let transportFailed = false;
  try {
    return await callAndParse(client, messages);
  } catch (err) {
    if (!(err instanceof SyntaxError) && !(err as { issues?: unknown }).issues) {
      transportFailed = true;
    }
  }

  if (transportFailed) {
    throw new AnalyzeError("Groq API call failed");
  }

  const retryMessages: GroqMessage[] = [
    ...messages,
    {
      role: "user",
      content: "Your last response was invalid JSON matching the schema. Respond again with ONLY the valid JSON object.",
    },
  ];

  try {
    return await callAndParse(client, retryMessages);
  } catch {
    throw new AnalyzeError("Groq returned invalid analysis output after retry");
  }
}
