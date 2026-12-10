"use client";

import { useEffect, useRef, useState } from "react";

export function PositionSharer({ trips }: { trips: Array<{ id: number; label: string }> }) {
  const [active, setActive] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const watch = useRef<number | null>(null);
  const last = useRef(0);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  async function send(body: object) {
    const r = await fetch("/api/agency/position", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: r.ok, d: (await r.json().catch(() => ({}))) as { error?: string } };
  }
  async function stop(tripId: number | null) {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    await wake.current?.release().catch(() => undefined);
    wake.current = null;
    if (tripId != null) await send({ tripId, stop: true });
    setActive(null);
  }
  async function start(tripId: number) {
    if (!("geolocation" in navigator)) return setMsg({ ok: false, text: "La localisation n'est pas disponible sur cet appareil." });
    setMsg(null);
    try { wake.current = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null; } catch { /* facultatif */ }
    setActive(tripId);
    watch.current = navigator.geolocation.watchPosition(
      async (p) => {
        if (Date.now() - last.current < 10000) return;
        last.current = Date.now();
        const { ok, d } = await send({ tripId, lat: p.coords.latitude, lng: p.coords.longitude, speedKmh: p.coords.speed != null ? p.coords.speed * 3.6 : undefined });
        setMsg(ok ? { ok: true, text: `Position envoyée à ${new Date().toLocaleTimeString("fr-FR")}` } : { ok: false, text: d.error ?? "Envoi impossible." });
      },
      () => { setMsg({ ok: false, text: "Autorisez la localisation dans le navigateur pour partager la position." }); stop(tripId); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }
  useEffect(() => () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); }, []);

  return (
    <div className="space-y-3">
      {trips.map((t) => (
        <div key={t.id} className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-white p-4">
          <span className="min-w-0 text-sm font-extrabold text-ink">{t.label}</span>
          {active === t.id ? (
            <button type="button" onClick={() => stop(t.id)} className="shrink-0 rounded-full bg-red-600 px-4 py-2 text-xs font-extrabold text-white">Arrêter</button>
          ) : (
            <button type="button" disabled={active !== null} onClick={() => start(t.id)} className="shrink-0 rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white disabled:opacity-40">Partager la position</button>
          )}
        </div>
      ))}
      {msg && <p className={`rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
      {active !== null && <p className="text-xs text-ink-soft">Gardez cette page ouverte pendant le trajet. La position est partagée toutes les 10 secondes jusqu&apos;à l&apos;arrêt.</p>}
    </div>
  );
}
