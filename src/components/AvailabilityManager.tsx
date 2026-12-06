"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Row = { id: number; fromDay: string; toDay: string; reason: string | null };
const input = "h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm";

export function AvailabilityManager({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [f, setF] = useState({ from: "", to: "", reason: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const call = async (body: Record<string, unknown>) => {
    const r = await fetch("/api/partner/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; message?: string };
    setMsg({ ok: r.ok, text: d.error ?? d.message ?? "" });
    if (r.ok) router.refresh();
    return r.ok;
  };
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section>
      <h2 className="font-display text-lg font-extrabold text-ink">Disponibilités</h2>
      <p className="text-xs text-ink-soft">Bloquez les dates où vous êtes complet ou fermé : aucune demande n&apos;arrivera sur ces jours.</p>
      <form className="mt-3 grid gap-2 rounded-2xl border border-ink/12 bg-paper p-4" onSubmit={async (e) => { e.preventDefault(); if (await call({ action: "block", ...f })) setF({ from: "", to: "", reason: "" }); }}>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] font-bold text-ink-soft">Du<input type="date" min={today} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, to: f.to && f.to < e.target.value ? e.target.value : f.to })} className={`${input} mt-1`} /></label>
          <label className="text-[11px] font-bold text-ink-soft">Au (inclus)<input type="date" min={f.from || today} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} className={`${input} mt-1`} /></label>
        </div>
        <input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="Motif (complet, fermé, travaux…)" className={input} />
        <button className="h-11 rounded-full bg-forest text-sm font-extrabold text-white">Bloquer ces dates</button>
      </form>
      {msg?.text && <p className={`mt-2 rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}
      <ul className="mt-3 space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-white p-3 text-sm">
            <span><b className="text-ink">{r.fromDay === r.toDay ? r.fromDay : `${r.fromDay} → ${r.toDay}`}</b>{r.reason ? <span className="text-ink-soft"> · {r.reason}</span> : null}</span>
            <button type="button" onClick={() => call({ action: "unblock", id: r.id })} className="text-xs font-extrabold text-danger">Rouvrir</button>
          </li>
        ))}
        {!rows.length && <li className="rounded-2xl border border-ink/10 bg-white p-3 text-sm text-ink-soft">Aucune période bloquée.</li>}
      </ul>
    </section>
  );
}
