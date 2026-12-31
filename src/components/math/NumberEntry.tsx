"use client";

import { useState } from "react";
import { readNumbers } from "@/lib/classroom";

// Keep partial edits (e.g. "-" and "0.") local until they are valid numbers.
export function NumberEntry({ label, value, onValue, limit = 1e6 }: {
  label: string; value: number; onValue: (value: number) => void; limit?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && !readNumbers(draft, 1, limit);
  return (
    <label className="block min-w-0 text-sm text-ozzy-dim">
      <span>{label}</span>
      <input type="text" inputMode="decimal" value={draft ?? String(value)}
        aria-invalid={invalid}
        className="mt-1 block min-h-10 w-full rounded-lg border border-ozzy-cyan/40 bg-black px-2 font-mono text-white aria-invalid:border-ozzy-coral"
        onChange={event => {
          const raw = event.currentTarget.value;
          setDraft(raw);
          const next = readNumbers(raw, 1, limit);
          if (next) onValue(next[0]);
        }}
        onBlur={() => setDraft(null)} />
      {invalid && <span role="status" className="text-ozzy-coral">Use fewer digits and check the range. Enter 0 or a magnitude from 1e−15 to {limit}. Keeping {value}.</span>}
    </label>
  );
}
