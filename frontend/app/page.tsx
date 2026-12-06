"use client";

import { useState } from "react";
import { ScanForm } from "@/components/ScanForm";
import { ResultCard } from "@/components/ResultCard";
import { scanContent, ApiError } from "@/lib/api";
import type { AnalyzeResponse, AnalyzeRequest } from "@/lib/types";

export default function Home() {
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(content: string, type?: AnalyzeRequest["type"]) {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await scanContent({ content, type });
      setResult(response);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-16">
        <header className="text-center">
          <h1 className="text-3xl font-bold tracking-tight">
            AI <span className="text-cyan-400">Scam Shield</span>
          </h1>
          <p className="mt-2 text-zinc-400">
            Paste a suspicious email, message, link, or offer. We&apos;ll tell you how risky it is and what to do.
          </p>
        </header>

        <ScanForm onSubmit={handleSubmit} loading={loading} />

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-950/40 p-4 text-red-200">
            {error}
          </div>
        )}

        {result && <ResultCard result={result} />}
      </main>
    </div>
  );
}
