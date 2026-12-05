"use client";

import { useState } from "react";

const input = "h-12 w-full rounded-xl border border-ink/12 bg-white px-3 text-sm font-semibold";

export function OrganizerForm({ defaultPhone }: { defaultPhone: string }) {
  const [f, setF] = useState({ name: "", city: "Douala", phone: defaultPhone, description: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await fetch("/api/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "become-organizer", ...f }) });
        const d = (await r.json().catch(() => ({}))) as { error?: string; message?: string };
        setBusy(false);
        setMsg({ ok: r.ok, text: d.error ?? d.message ?? "" });
      }}
    >
      <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Nom de votre activité ou agence (ex. Kribi Aventures)" className={input} />
      <input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="Ville principale" className={input} />
      <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" placeholder="Téléphone (WhatsApp)" className={input} />
      <textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Présentez ce que vous proposez" className={`${input} h-28 py-3`} />
      {msg && <p className={`rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}
      <button disabled={busy || msg?.ok} className="h-12 rounded-full bg-orange font-display text-sm font-extrabold text-ink disabled:opacity-50">{busy ? "Envoi…" : "Envoyer ma demande"}</button>
    </form>
  );
}
