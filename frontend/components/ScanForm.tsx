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
    <div>
      <textarea
        placeholder="Paste an email, message, link, or offer..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      <div>
        {TYPE_CHIPS.map((chip) => (
          <button
            key={chip.value}
            type="button"
            aria-pressed={type === chip.value}
            onClick={() => setType(type === chip.value ? undefined : chip.value)}
          >
            {chip.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSubmit(content.trim(), type)}
      >
        Scan
      </button>
    </div>
  );
}
