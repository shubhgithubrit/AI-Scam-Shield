import { AnalyzeRequestSchema } from "@/lib/types";
import { analyzeContent, AnalyzeError, getGroqClient, type GroqClientLike } from "@/lib/groq";

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  const parsed = AnalyzeRequestSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const client = getGroqClient() as unknown as GroqClientLike;
    const result = await analyzeContent(parsed.data.content, parsed.data.type, client);
    return Response.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof AnalyzeError) {
      return Response.json(
        { error: "Could not analyze this content. Please try again." },
        { status: 502 },
      );
    }
    throw err;
  }
}
