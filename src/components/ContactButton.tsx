"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ContactButton({ kind, refId, className, label = "Contacter" }: { kind: "partner" | "agency"; refId: string; className?: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        disabled={busy}
        className={className ?? "h-11 rounded-full border border-forest px-5 text-sm font-extrabold text-forest disabled:opacity-50"}
        onClick={async () => {
          setBusy(true);
          setError("");
          const response = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start", kind, ref: refId }) });
          const data = (await response.json().catch(() => ({}))) as { id?: number; error?: string };
          setBusy(false);
          if (response.status === 401) return router.push(`/connexion?next=${encodeURIComponent(window.location.pathname)}`);
          if (!response.ok || !data.id) return setError(data.error ?? "Impossible d'ouvrir la discussion.");
          router.push(`/messages/${data.id}`);
        }}
      >
        💬 {label}
      </button>
      {error && <span className="mt-1 max-w-[220px] text-[11px] font-bold text-danger">{error}</span>}
    </span>
  );
}
