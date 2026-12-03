"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function FavoriteButton({ kind, refId, initial }: { kind: "partner" | "agency"; refId: string; initial: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  return (
    <button
      type="button"
      aria-label={on ? "Retirer des favoris" : "Ajouter aux favoris"}
      aria-pressed={on}
      onClick={async () => {
        const response = await fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ref: refId }) });
        if (response.status === 401) return router.push(`/connexion?next=${encodeURIComponent(window.location.pathname)}`);
        const data = (await response.json().catch(() => ({}))) as { favorite?: boolean };
        if (response.ok) setOn(Boolean(data.favorite));
      }}
      className="grid h-11 w-11 place-items-center rounded-full bg-ink/55 text-white backdrop-blur-md"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill={on ? "#ffc21a" : "none"} stroke={on ? "#ffc21a" : "currentColor"} strokeWidth="2" strokeLinejoin="round"><path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.5 12 21 12 21z" /></svg>
    </button>
  );
}
