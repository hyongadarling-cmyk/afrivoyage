"use client";

import { useState } from "react";

export function ReadMore({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 220;
  return (
    <p className="mt-2 text-sm leading-relaxed text-ink-soft">
      {long && !open ? `${text.slice(0, 220).trimEnd()}… ` : `${text} `}
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className="font-extrabold text-forest">
          {open ? "Réduire" : "Lire la suite"}
        </button>
      )}
    </p>
  );
}
