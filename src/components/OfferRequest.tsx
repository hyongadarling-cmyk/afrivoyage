"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Summary = { ref: string; title: string; partner: string; phone: string | null; date: string; people: number; guestName: string; guestPhone: string; total: number };
const input = "h-11 w-full rounded-xl border border-ink/12 bg-white px-3 text-sm font-semibold";

export function OfferRequest({ offerId, unit, price, maxPeople, signedIn, defaultName, defaultPhone, own }: { offerId: number; unit: string; price: number; maxPeople: number; signedIn: boolean; defaultName: string; defaultPhone: string; own: boolean }) {
  const router = useRouter();
  const [f, setF] = useState({ date: "", people: 1, nights: 1, guestName: defaultName, guestPhone: defaultPhone, notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Summary | null>(null);
  const qty = unit === "nuit" ? f.nights : f.people;
  const total = price * qty;

  if (done) {
    return (
      <div className="mt-3 rounded-2xl bg-white p-4 text-sm ring-1 ring-forest/30">
        <p className="font-display text-base font-extrabold text-forest">✔ Demande envoyée</p>
        <p className="mt-1 text-ink-soft">En attente de confirmation par <b className="text-ink">{done.partner}</b>.</p>
        <dl className="mt-3 divide-y divide-ink/10">
          {([["Référence", done.ref], ["Offre", done.title], ["Date", done.date], ["Pour", `${done.people} personne(s)`], ["Réservé par", `${done.guestName} · ${done.guestPhone}`], ["Total estimé", `${done.total.toLocaleString("fr-FR")} FCFA`], ["Paiement", "Après acceptation (aucun débit pour l'instant)"]] as Array<[string, string]>).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-1.5"><dt className="text-ink-soft">{k}</dt><dd className="text-right font-bold text-ink">{v}</dd></div>
          ))}
        </dl>
      </div>
    );
  }
  if (own) return <p className="mt-3 text-sm text-ink-soft">C&apos;est votre offre : les demandes arrivent dans « Mon établissement ».</p>;

  return (
    <form
      className="mt-3 grid gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!signedIn) return router.push(`/connexion?mode=signup&next=${encodeURIComponent(window.location.pathname)}`);
        setBusy(true);
        setError("");
        const r = await fetch("/api/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", offerId, ...f }) });
        const d = (await r.json().catch(() => ({}))) as { summary?: Summary; error?: string };
        setBusy(false);
        if (!r.ok || !d.summary) return setError(d.error ?? "Demande non envoyée.");
        setDone(d.summary);
      }}
    >
      <input value={f.guestName} onChange={(e) => setF({ ...f, guestName: e.target.value })} placeholder="Nom et prénom" className={input} />
      <input value={f.guestPhone} onChange={(e) => setF({ ...f, guestPhone: e.target.value })} inputMode="tel" placeholder="Téléphone (WhatsApp)" className={input} />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[11px] font-bold text-ink-soft">{unit === "nuit" ? "Arrivée" : "Date"}<input type="date" value={f.date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setF({ ...f, date: e.target.value })} className={`${input} mt-1`} /></label>
        {unit === "nuit" ? (
          <label className="text-[11px] font-bold text-ink-soft">Nuits<input type="number" min={1} max={60} value={f.nights} onChange={(e) => setF({ ...f, nights: Number(e.target.value) })} className={`${input} mt-1`} /></label>
        ) : (
          <label className="text-[11px] font-bold text-ink-soft">Personnes<input type="number" min={1} max={maxPeople} value={f.people} onChange={(e) => setF({ ...f, people: Number(e.target.value) })} className={`${input} mt-1`} /></label>
        )}
      </div>
      <input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Précisions (facultatif)" className={input} />
      <p className="text-sm font-bold text-ink">Total estimé : {total.toLocaleString("fr-FR")} FCFA</p>
      {error && <p className="text-xs font-bold text-danger">{error}</p>}
      <button disabled={busy} className="h-12 rounded-full bg-orange font-display text-sm font-extrabold text-ink disabled:opacity-50">{busy ? "Envoi…" : signedIn ? "Envoyer la demande" : "Se connecter pour demander"}</button>
    </form>
  );
}
