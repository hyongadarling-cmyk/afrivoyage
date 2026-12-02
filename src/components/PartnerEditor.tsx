"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Offer = { name: string; priceFcfa: number; note?: string };
export type EditablePartner = { kind: string; description: string | null; openingHours: string | null; stopServed: string | null; address: string | null; priceFromFcfa: number; capacity: number; coverUrl: string | null; logoUrl: string | null; offers: Offer[] };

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
        <p className="font-extrabold text-ink">Bannière et logo</p>
        <div className="mt-3 h-32 overflow-hidden rounded-xl bg-forest/20">{f.coverUrl && <img src={f.coverUrl} alt="" className="h-full w-full object-cover" />}</div>
        <input type="file" accept="image/*" onChange={(e) => pick("coverUrl", e.target.files?.[0])} className="mt-2 block w-full text-xs" />
        <div className="mt-3 flex items-center gap-3">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-forest/20">{f.logoUrl && <img src={f.logoUrl} alt="" className="h-full w-full object-cover" />}</div>
          <input type="file" accept="image/*" onChange={(e) => pick("logoUrl", e.target.files?.[0])} className="block w-full text-xs" />
        </div>
        <p className="mt-2 text-[11px] text-ink-soft">Les photos sont réduites automatiquement avant l&apos;envoi.</p>
      </div>
      <div className="space-y-2 rounded-2xl border border-ink/12 bg-paper p-4">
        <p className="font-extrabold text-ink">Informations</p>
        <textarea value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Présentation" className={`${input} h-24 py-2`} />
        <input value={f.address ?? ""} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="Adresse" className={input} />
        <input value={f.openingHours ?? ""} onChange={(e) => setF({ ...f, openingHours: e.target.value })} placeholder="Horaires (ex. 7h–22h)" className={input} />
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
