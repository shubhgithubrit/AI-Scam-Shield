"use client";

import { useState } from "react";

type TypeHint = "email" | "link" | "message" | "offer";

const TYPE_CHIPS: { value: TypeHint; label: string }[] = [
  { value: "email", label: "Email" },
  { value: "link", label: "Link" },
  { value: "message", label: "Message" },
  { value: "offer", label: "Offer" },
];

export function ScanForm({
  onSubmit,
  loading,
}: {
  onSubmit: (content: string, type?: TypeHint) => void;
  loading: boolean;
}) {
  const [content, setContent] = useState("");
  const [type, setType] = useState<TypeHint | undefined>(undefined);

  const disabled = content.trim().length === 0 || loading;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
      <textarea
        placeholder="Paste an email, message, link, or offer..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={6}
        className="w-full resize-none rounded-lg border border-zinc-700 bg-zinc-950 p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500 focus:outline-none"
      />
      <div className="flex flex-wrap gap-2">
        {TYPE_CHIPS.map((chip) => (
          <button
            key={chip.value}
            type="button"
            aria-pressed={type === chip.value}
            onClick={() => setType(type === chip.value ? undefined : chip.value)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              type === chip.value
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-300"
                : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSubmit(content.trim(), type)}
        className="rounded-lg bg-cyan-500 py-2.5 font-semibold text-zinc-950 transition-colors enabled:hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
      >
        {loading ? "Scanning..." : "Scan"}
      </button>
    </div>
  );
}
