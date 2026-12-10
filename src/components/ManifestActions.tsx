"use client";

import { useState } from "react";

export function ManifestActions({ tripId }: { tripId: number }) {
  const [msg, setMsg] = useState("");
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    const r = await fetch("/api/agency/notify-trip", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tripId, message: msg }) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; count?: number };
    setBusy(false);
    setState(r.ok ? { ok: true, text: `Message envoyé à ${d.count} passager(s).` } : { ok: false, text: d.error ?? "Envoi impossible." });
    if (r.ok) setMsg("");
  }
  return (
    <div className="mt-3 space-y-2 print:hidden">
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={300} rows={2} placeholder="Message aux passagers (retard, quai, changement d'heure…)" className="w-full rounded-xl border border-ink/15 bg-white p-3 text-sm" />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={send} className="rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50">Prévenir les passagers</button>
        <button type="button" onClick={() => window.print()} className="rounded-full border border-forest px-4 py-2 text-xs font-extrabold text-forest">Imprimer le manifeste</button>
        {state && <span className={`text-xs font-bold ${state.ok ? "text-forest" : "text-red-600"}`}>{state.text}</span>}
      </div>
    </div>
  );
}
