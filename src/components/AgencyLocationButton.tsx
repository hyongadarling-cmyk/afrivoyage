"use client";

import { useState } from "react";

export function AgencyLocationButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  function run() {
    if (!("geolocation" in navigator)) return setMsg({ ok: false, text: "La localisation n'est pas disponible sur cet appareil." });
    setBusy(true);
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const r = await fetch("/api/agency/location", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude }) });
        const d = (await r.json().catch(() => ({}))) as { error?: string; message?: string };
        setBusy(false);
        setMsg({ ok: r.ok, text: d.error ?? d.message ?? "" });
      },
      () => { setBusy(false); setMsg({ ok: false, text: "Autorisez la localisation dans le navigateur, puis réessayez." }); },
      { enableHighAccuracy: true, timeout: 20000 },
    );
  }
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-4">
      <p className="font-display text-base font-extrabold text-ink">Position sur la carte</p>
      <p className="mt-1 text-xs text-ink-soft">Placez-vous à l&apos;agence, puis touchez le bouton : les voyageurs verront votre emplacement exact et pourront demander l&apos;itinéraire.</p>
      <button type="button" disabled={busy} onClick={run} className="mt-3 rounded-full bg-orange px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50">{busy ? "Localisation…" : "Utiliser ma position actuelle"}</button>
      {msg && <p className={`mt-3 rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}
