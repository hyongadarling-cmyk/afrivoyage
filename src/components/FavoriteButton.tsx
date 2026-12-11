"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function FavoriteButton({ kind, refId, initial, variant = "dark" }: { kind: "agency"; refId: string; initial: boolean; variant?: "dark" | "light" }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      aria-label={on ? "Retirer des favoris" : "Ajouter aux favoris"}
      aria-pressed={on}
      onClick={async () => {
        setBusy(true);
        try {
          const response = await fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ref: refId }) });
          if (response.status === 401) return router.push(`/connexion?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          const data = (await response.json().catch(() => ({}))) as { favorite?: boolean; error?: string };
          if (response.ok) { setOn(Boolean(data.favorite)); router.refresh(); }
          else window.alert(data.error ?? "Impossible d'enregistrer le favori pour le moment.");
        } catch {
          window.alert("Pas de connexion : réessayez dans un instant.");
        } finally {
          setBusy(false);
        }
      }}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full disabled:opacity-50 ${variant === "light" ? "border border-ink/15 bg-white text-ink" : "bg-ink/55 text-white backdrop-blur-md"}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill={on ? "#ef4444" : "none"} stroke={on ? "#ef4444" : "currentColor"} strokeWidth="2" strokeLinejoin="round"><path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.5 12 21 12 21z" /></svg>
    </button>
  );
}
