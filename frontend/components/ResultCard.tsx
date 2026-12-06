import type { AnalyzeResponse } from "@/lib/types";
import { riskBadge } from "@/lib/riskDisplay";

export function ResultCard({ result }: { result: AnalyzeResponse }) {
  const badge = riskBadge(result.risk_level);

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
      <div className="flex items-center gap-3">
        <span className={`rounded-full px-3 py-1 text-sm font-semibold text-zinc-950 ${badge.colorClass}`}>
          {badge.label}
        </span>
        <span className="text-sm text-zinc-400">{result.category.replace(/_/g, " ")}</span>
      </div>
      <p className="text-zinc-200">{result.explanation}</p>
      {result.red_flags.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-semibold text-zinc-400">Red flags</h3>
          <ul className="list-inside list-disc text-sm text-zinc-300">
            {result.red_flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </div>
      )}
      {result.recommended_actions.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-semibold text-zinc-400">What to do</h3>
          <ul className="list-inside list-disc text-sm text-zinc-300">
            {result.recommended_actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
