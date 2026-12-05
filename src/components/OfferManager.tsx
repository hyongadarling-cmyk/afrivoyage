"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type OfferRow = { id: number; type: string; title: string; city: string; priceFcfa: number; unit: string; duration: string | null; capacity: number | null; description: string | null; included: string | null; excluded: string | null; status: string; hasCover: boolean };

const TYPES: Array<[string, string, string]> = [["hebergement", "Logement", "nuit"], ["activite", "Activité", "personne"], ["circuit", "Circuit", "personne"], ["transport", "Transport", "trajet"]];
const input = "h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm";
const empty = { id: 0, type: "activite", title: "", city: "", priceFcfa: 0, unit: "personne", duration: "", capacity: "", description: "", included: "", excluded: "", cover: undefined as string | null | undefined };

function compress(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1200 / img.width);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => reject(new Error("Image illisible"));
    img.src = url;
  });
}

export function OfferManager({ rows, published }: { rows: OfferRow[]; published: boolean }) {
  const router = useRouter();
  const [f, setF] = useState<typeof empty | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const call = async (body: Record<string, unknown>) => {
    setBusy(true);
    const r = await fetch("/api/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; message?: string };
    setBusy(false);
    setMsg({ ok: r.ok, text: d.error ?? d.message ?? "" });
    if (r.ok) router.refresh();
    return r.ok;
  };
  const edit = (o: OfferRow) => setF({ id: o.id, type: o.type, title: o.title, city: o.city, priceFcfa: o.priceFcfa, unit: o.unit, duration: o.duration ?? "", capacity: o.capacity ? String(o.capacity) : "", description: o.description ?? "", included: o.included ?? "", excluded: o.excluded ?? "", cover: undefined });

  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-extrabold text-ink">Mes offres</h2>
        {!f && <button type="button" onClick={() => setF({ ...empty })} className="h-9 rounded-full bg-forest px-4 text-xs font-extrabold text-white">+ Ajouter</button>}
      </div>
      {!published && <p className="mt-2 rounded-xl bg-orange/15 p-3 text-xs font-bold text-ink">Vos offres seront visibles dès la validation de votre profil par l&apos;équipe AfriVoyage.</p>}
      {msg?.text && <p className={`mt-2 rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}

      {f && (
        <form
          className="mt-3 grid gap-2 rounded-2xl border border-ink/12 bg-paper p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call({ action: "save", ...f, id: f.id || undefined })) setF(null);
          }}
        >
          <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, unit: TYPES.find((t) => t[0] === e.target.value)?.[2] ?? f.unit })} className={input}>
            {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Titre (ex. Excursion aux chutes de la Lobé)" className={input} />
          <div className="grid grid-cols-2 gap-2">
            <input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="Ville" className={input} />
            <input value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value })} placeholder="Durée (ex. 1 journée)" className={input} />
            <input type="number" value={f.priceFcfa} onChange={(e) => setF({ ...f, priceFcfa: Number(e.target.value) })} placeholder="Prix FCFA" className={input} />
            <select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} className={input}>{["nuit", "personne", "jour", "trajet"].map((u) => <option key={u} value={u}>par {u}</option>)}</select>
          </div>
          <input type="number" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} placeholder="Capacité maximale (facultatif)" className={input} />
          <textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Description" className={`${input} h-24 py-2`} />
          <textarea value={f.included} onChange={(e) => setF({ ...f, included: e.target.value })} placeholder="Inclus (une ligne par élément)" className={`${input} h-20 py-2`} />
          <textarea value={f.excluded} onChange={(e) => setF({ ...f, excluded: e.target.value })} placeholder="Non inclus (une ligne par élément)" className={`${input} h-20 py-2`} />
          <label className="text-xs font-bold text-ink-soft">Photo principale{f.id ? " (laisser vide pour garder l'actuelle)" : ""}
            <input type="file" accept="image/*" className="mt-1 block w-full text-xs" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setF({ ...f, cover: await compress(file).catch(() => undefined) }); }} />
          </label>
          {f.cover && <img src={f.cover} alt="" className="h-24 w-full rounded-xl object-cover" />}
          <div className="flex gap-2">
            <button type="button" onClick={() => setF(null)} className="h-11 flex-1 rounded-full border border-ink/15 text-sm font-extrabold">Annuler</button>
            <button disabled={busy} className="h-11 flex-1 rounded-full bg-forest text-sm font-extrabold text-white disabled:opacity-50">Enregistrer</button>
          </div>
        </form>
      )}

      <ul className="mt-3 space-y-2">
        {rows.map((o) => (
          <li key={o.id} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-white p-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold text-ink">{o.title}</span>
              <span className="block text-xs text-ink-soft">{TYPES.find((t) => t[0] === o.type)?.[1]} · {o.city} · {o.priceFcfa.toLocaleString("fr-FR")} FCFA / {o.unit} · {o.status === "actif" ? "En ligne" : "Désactivée"}</span>
            </span>
            <button type="button" onClick={() => edit(o)} className="text-xs font-extrabold text-forest">Modifier</button>
            <button type="button" disabled={busy} onClick={() => call({ action: "toggle", id: o.id })} className="text-xs font-extrabold text-ink-soft">{o.status === "actif" ? "Désactiver" : "Activer"}</button>
            <button type="button" disabled={busy} onClick={() => window.confirm("Supprimer définitivement cette offre ?") && call({ action: "delete", id: o.id })} className="text-xs font-extrabold text-danger">Suppr.</button>
          </li>
        ))}
        {!rows.length && !f && <li className="rounded-2xl border border-ink/10 bg-white p-4 text-sm text-ink-soft">Aucune offre. Touchez « + Ajouter » pour publier votre première activité, circuit, logement ou service de transport.</li>}
      </ul>
    </section>
  );
}
