"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type ParcelRow = { id: number; code: string; receiverName: string; receiverPhone: string; description: string; priceFcfa: number; status: string; tripLabel: string | null };
export const PARCEL_STATUS: Record<string, string> = { depose: "Déposé", en_route: "En route", arrive: "Arrivé", retire: "Retiré" };
const input = "h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm";

export function ParcelsManager({ parcels, trips }: { parcels: ParcelRow[]; trips: Array<{ id: number; label: string }> }) {
  const router = useRouter();
  const [f, setF] = useState({ senderName: "", senderPhone: "", receiverName: "", receiverPhone: "", description: "", priceFcfa: "", tripId: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  async function post(body: object) {
    const r = await fetch("/api/agency/parcels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: r.ok, d: (await r.json().catch(() => ({}))) as { error?: string; code?: string } };
  }
  async function create() {
    setBusy(true);
    const { ok, d } = await post({ action: "create", ...f });
    setBusy(false);
    setMsg(ok ? { ok: true, text: `Colis enregistré. Code de suivi : ${d.code}` } : { ok: false, text: d.error ?? "Enregistrement impossible." });
    if (ok) { setF({ senderName: "", senderPhone: "", receiverName: "", receiverPhone: "", description: "", priceFcfa: "", tripId: "" }); router.refresh(); }
  }
  async function status(id: number, s: string) { await post({ action: "status", id, status: s }); router.refresh(); }
  return (
    <div className="space-y-6">
      <section className="space-y-2 rounded-2xl border border-ink/10 bg-white p-4">
        <h2 className="font-display text-lg font-extrabold text-ink">Enregistrer un colis</h2>
        <input className={input} placeholder="Nom de l'expéditeur *" value={f.senderName} onChange={(e) => set("senderName", e.target.value)} />
        <input className={input} placeholder="Téléphone expéditeur *" inputMode="tel" value={f.senderPhone} onChange={(e) => set("senderPhone", e.target.value)} />
        <input className={input} placeholder="Nom du destinataire *" value={f.receiverName} onChange={(e) => set("receiverName", e.target.value)} />
        <input className={input} placeholder="Téléphone destinataire *" inputMode="tel" value={f.receiverPhone} onChange={(e) => set("receiverPhone", e.target.value)} />
        <input className={input} placeholder="Description (ex. carton de vêtements) *" value={f.description} onChange={(e) => set("description", e.target.value)} />
        <input className={input} placeholder="Prix du transport en FCFA" inputMode="numeric" value={f.priceFcfa} onChange={(e) => set("priceFcfa", e.target.value.replace(/\D/g, ""))} />
        <select className={input} value={f.tripId} onChange={(e) => set("tripId", e.target.value)}>
          <option value="">Départ (facultatif)</option>
          {trips.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <button type="button" disabled={busy} onClick={create} className="h-11 w-full rounded-full bg-orange text-sm font-extrabold text-white disabled:opacity-50">Enregistrer le colis</button>
        {msg && <p className={`rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
      </section>
      <section>
        <h2 className="font-display text-lg font-extrabold text-ink">Colis récents</h2>
        {!parcels.length ? <p className="mt-2 text-sm text-ink-soft">Aucun colis enregistré.</p> : (
          <ul className="mt-3 space-y-3">
            {parcels.map((p) => (
              <li key={p.id} className="rounded-2xl border border-ink/10 bg-white p-4 text-sm">
                <p className="flex items-center justify-between gap-2"><span className="font-extrabold text-ink">{p.code}</span><span className="rounded-full bg-sand px-2.5 py-1 text-[11px] font-extrabold text-ink">{PARCEL_STATUS[p.status] ?? p.status}</span></p>
                <p className="mt-1 text-ink-soft">{p.description} → {p.receiverName} ({p.receiverPhone}){p.tripLabel ? ` · ${p.tripLabel}` : ""}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(PARCEL_STATUS).filter(([k]) => k !== p.status).map(([k, label]) => (
                    <button key={k} type="button" onClick={() => status(p.id, k)} className="rounded-full border border-forest px-3 py-1 text-xs font-extrabold text-forest">{label}</button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
