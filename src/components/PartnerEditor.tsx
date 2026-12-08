"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Offer = { name: string; priceFcfa: number; note?: string };
export type EditablePartner = { kind: string; description: string | null; openingHours: string | null; stopServed: string | null; address: string | null; contactPhone: string | null; priceFromFcfa: number; capacity: number; coverUrl: string | null; logoUrl: string | null; gallery: string[]; offers: Offer[] };

const input = "h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm";

/* Réduit la photo avant envoi (largeur max, JPEG) : ~100-250 Ko au lieu de plusieurs Mo. */
function compress(file: File, maxWidth: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Image illisible"));
    img.src = url;
  });
}

export function PartnerEditor({ initial }: { initial: EditablePartner }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const hotel = f.kind === "hotel";

  const pick = async (key: "coverUrl" | "logoUrl", file?: File) => {
    if (!file) return;
    try {
      setF({ ...f, [key]: await compress(file, key === "coverUrl" ? 1400 : 320, key === "coverUrl" ? 0.72 : 0.8) });
    } catch {
      setMsg({ ok: false, text: "Image illisible." });
    }
  };

  const save = async () => {
    setBusy(true);
    const response = await fetch("/api/partner/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
    setBusy(false);
    setMsg({ ok: response.ok, text: data.error ?? data.message ?? "" });
    if (response.ok) router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-ink/12 bg-paper p-4">
        <p className="font-extrabold text-ink">Bannière * et logo * <span className="text-[11px] font-normal text-ink-soft">(obligatoires)</span></p>
        <div className="mt-3 h-32 overflow-hidden rounded-xl bg-forest/20">{f.coverUrl && <img src={f.coverUrl} alt="" className="h-full w-full object-cover" />}</div>
        <input type="file" accept="image/*" onChange={(e) => pick("coverUrl", e.target.files?.[0])} className="mt-2 block w-full text-xs" />
        <div className="mt-3 flex items-center gap-3">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-forest/20">{f.logoUrl && <img src={f.logoUrl} alt="" className="h-full w-full object-cover" />}</div>
          <input type="file" accept="image/*" onChange={(e) => pick("logoUrl", e.target.files?.[0])} className="block w-full text-xs" />
        </div>
        <p className="mt-4 text-sm font-extrabold text-ink">Galerie ({f.gallery.length}/5)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {f.gallery.map((g, i) => (
            <span key={i} className="relative h-16 w-16 overflow-hidden rounded-xl bg-forest/20">
              <img src={g} alt="" className="h-full w-full object-cover" />
              <button type="button" aria-label="Retirer la photo" onClick={() => setF({ ...f, gallery: f.gallery.filter((_, j) => j !== i) })} className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-ink/70 text-xs text-white">×</button>
            </span>
          ))}
        </div>
        {f.gallery.length < 5 && (
          <input type="file" accept="image/*" multiple className="mt-2 block w-full text-xs" onChange={async (e) => {
            const files = Array.from(e.target.files ?? []).slice(0, 5 - f.gallery.length);
            const added: string[] = [];
            for (const file of files) {
              try { added.push(await compress(file, 1000, 0.7)); } catch { /* image illisible ignorée */ }
            }
            setF((prev) => ({ ...prev, gallery: [...prev.gallery, ...added].slice(0, 5) }));
            e.target.value = "";
          }} />
        )}
        <p className="mt-2 text-[11px] text-ink-soft">Les photos sont réduites automatiquement avant l&apos;envoi.</p>
      </div>
      <div className="space-y-2 rounded-2xl border border-ink/12 bg-paper p-4">
        <p className="font-extrabold text-ink">Informations</p>
        <textarea value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Présentation" className={`${input} h-24 py-2`} />
        <input value={f.address ?? ""} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="Adresse *" className={input} />
        <input value={f.contactPhone ?? ""} onChange={(e) => setF({ ...f, contactPhone: e.target.value })} placeholder="Téléphone *  (+237 6 99 00 11 22)" className={input} />
        <input value={f.openingHours ?? ""} onChange={(e) => setF({ ...f, openingHours: e.target.value })} placeholder="Horaires * (ex. 7h–22h)" className={input} />
        {!hotel && <input value={f.stopServed ?? ""} onChange={(e) => setF({ ...f, stopServed: e.target.value })} placeholder="Arrêt du bus desservi (ex. Éséka, gare routière)" className={input} />}
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-bold">{hotel ? "Prix de la nuit dès" : "Panier moyen"} (FCFA)<input type="number" value={f.priceFromFcfa} onChange={(e) => setF({ ...f, priceFromFcfa: Number(e.target.value) })} className={input} /></label>
          <label className="text-xs font-bold">{hotel ? "Chambres" : "Couverts"}<input type="number" value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} className={input} /></label>
        </div>
      </div>
      <div className="rounded-2xl border border-ink/12 bg-paper p-4">
        <p className="font-extrabold text-ink">{hotel ? "Chambres et tarifs" : "Menu"}</p>
        <div className="mt-2 space-y-2">
          {f.offers.map((o, i) => (
            <div key={i} className="flex gap-2">
              <input value={o.name} onChange={(e) => setF({ ...f, offers: f.offers.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} placeholder={hotel ? "Chambre double" : "Poulet DG"} className={`${input} min-w-0 flex-1`} />
              <input type="number" value={o.priceFcfa} onChange={(e) => setF({ ...f, offers: f.offers.map((x, j) => (j === i ? { ...x, priceFcfa: Number(e.target.value) } : x)) })} className={`${input} w-28`} aria-label="Prix" />
              <button type="button" aria-label="Supprimer" onClick={() => setF({ ...f, offers: f.offers.filter((_, j) => j !== i) })} className="h-11 w-11 shrink-0 rounded-xl border border-danger/40 text-danger">×</button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setF({ ...f, offers: [...f.offers, { name: "", priceFcfa: f.priceFromFcfa }] })} className="mt-2 text-sm font-extrabold text-forest underline">+ Ajouter une ligne</button>
      </div>
      {msg?.text && <p className={`rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}
      <button type="button" disabled={busy} onClick={save} className="h-12 w-full rounded-full bg-forest text-sm font-extrabold text-white disabled:opacity-50">Enregistrer</button>
    </div>
  );
}

const ORDER_STATUS: Record<string, [string, string]> = {
  en_attente: ["En attente de votre réponse", "bg-orange/15 text-ink"],
  confirme: ["Acceptée", "bg-forest/10 text-forest"],
  refuse: ["Refusée", "bg-danger/10 text-danger"],
  annulee: ["Annulée par le client", "bg-ink/5 text-ink-soft"],
};

export type PartnerOrderRow = { id: number; ref: string; label: string; quantity: number; amount: number; status: string; createdAt: string; guestName: string; guestPhone: string; checkIn: string; notes: string };

export function PartnerOrders({ rows }: { rows: PartnerOrderRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const decide = async (orderId: number, decision: "accept" | "refuse") => {
    let reason = "";
    if (decision === "refuse") {
      reason = window.prompt("Motif du refus (le client le verra) :")?.trim() ?? "";
      if (!reason) return;
    }
    setBusy(orderId);
    const response = await fetch("/api/partner/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "order-decision", orderId, decision, reason }) });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    setError(response.ok ? null : (data.error ?? "Erreur"));
    router.refresh();
  };
  if (!rows.length) return <p className="rounded-2xl border border-ink/10 bg-white p-4 text-sm text-ink-soft">Aucune demande pour le moment.</p>;
  return (
    <div className="space-y-2">
      {error && <p className="rounded-xl bg-danger/10 p-3 text-sm font-bold text-danger">{error}</p>}
      {rows.map((o) => {
        const [label, tone] = ORDER_STATUS[o.status] ?? [o.status, "bg-ink/5"];
        return (
          <div key={o.id} className="rounded-2xl border border-ink/10 bg-white p-4 text-sm">
            <div className="flex items-start justify-between gap-2"><p className="font-extrabold text-ink">{o.label}</p><span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${tone}`}>{label}</span></div>
            <p className="mt-1 text-xs text-ink-soft">Réf. {o.ref} · {o.amount.toLocaleString("fr-FR")} FCFA{o.checkIn ? ` · arrivée le ${o.checkIn}` : ""}</p>
            <p className="mt-2 text-xs"><b>Client :</b> {o.guestName || "—"} · <a href={`tel:${o.guestPhone.replace(/\s/g, "")}`} className="font-bold text-forest underline">{o.guestPhone || "—"}</a></p>
            {o.notes && <p className="mt-1 text-xs text-ink-soft">Note : {o.notes}</p>}
            {o.status === "en_attente" && (
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" disabled={busy === o.id} onClick={() => decide(o.id, "refuse")} className="h-9 rounded-full border border-danger/40 px-4 text-xs font-extrabold text-danger disabled:opacity-50">Refuser</button>
                <button type="button" disabled={busy === o.id} onClick={() => decide(o.id, "accept")} className="h-9 rounded-full bg-forest px-4 text-xs font-extrabold text-white disabled:opacity-50">Accepter</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
