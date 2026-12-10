"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type ProfileInit = { logoUrl: string | null; coverUrl: string | null; phone: string; whatsapp: string; email: string; address: string; website: string; foundedYear: string; city: string; tagline: string; description: string; services: string };

const input = "h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm";

function compress(file: File, maxWidth: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Image illisible"));
    img.src = url;
  });
}

export function AgencyProfileForm({ initial }: { initial: ProfileInit }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof ProfileInit, v: string | null) => setF((p) => ({ ...p, [k]: v }));
  const pick = async (k: "logoUrl" | "coverUrl", file?: File) => {
    if (!file) return;
    try { set(k, await compress(file, k === "coverUrl" ? 1400 : 320, k === "coverUrl" ? 0.72 : 0.85)); } catch { setMsg({ ok: false, text: "Image illisible." }); }
  };
  const save = async () => {
    setBusy(true);
    const r = await fetch("/api/agency/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, services: f.services.split(",").map((s) => s.trim()).filter(Boolean) }) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; message?: string };
    setBusy(false);
    setMsg({ ok: r.ok, text: d.error ?? d.message ?? (r.ok ? "" : `Erreur ${r.status}. Réessayez ou contactez le support.`) });
    if (r.ok) router.refresh();
  };
  const L = ({ t, req }: { t: string; req?: boolean }) => <span className="text-xs font-bold text-ink">{t}{req ? <b className="text-danger"> *</b> : null}</span>;
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-ink/12 bg-paper p-4">
        <p className="font-extrabold text-ink">Logo <b className="text-danger">*</b> et bannière</p>
        <div className="mt-3 flex items-center gap-3">
          <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-ink/12 bg-white">{f.logoUrl ? <img src={f.logoUrl} alt="Logo" className="h-full w-full object-contain" /> : <span className="text-[11px] text-ink-soft">Logo</span>}</div>
          <input type="file" accept="image/*" onChange={(e) => pick("logoUrl", e.target.files?.[0])} className="block w-full text-xs" />
        </div>
        <div className="mt-3 h-28 overflow-hidden rounded-xl bg-forest/15">{f.coverUrl && <img src={f.coverUrl} alt="" className="h-full w-full object-cover" />}</div>
        <input type="file" accept="image/*" onChange={(e) => pick("coverUrl", e.target.files?.[0])} className="mt-2 block w-full text-xs" />
        <p className="mt-1 text-[11px] text-ink-soft">Les images sont réduites automatiquement avant l&apos;envoi.</p>
      </div>
      <div className="space-y-2 rounded-2xl border border-ink/12 bg-paper p-4">
        <p className="font-extrabold text-ink">Informations essentielles</p>
        <label className="block"><L t="Ville du siège" req /><input className={input} value={f.city} onChange={(e) => set("city", e.target.value)} /></label>
        <label className="block"><L t="Adresse du siège" req /><input className={input} value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Quartier, rue, repère" /></label>
        <label className="block"><L t="Téléphone" req /><input className={input} value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+237 6 99 00 11 22" /></label>
        <label className="block"><L t="WhatsApp" /><input className={input} value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></label>
        <label className="block"><L t="E-mail" /><input className={input} value={f.email} onChange={(e) => set("email", e.target.value)} /></label>
        <label className="block"><L t="Site web" /><input className={input} value={f.website} onChange={(e) => set("website", e.target.value)} /></label>
        <label className="block"><L t="Année de création" /><input className={input} inputMode="numeric" value={f.foundedYear} onChange={(e) => set("foundedYear", e.target.value)} placeholder="2016" /></label>
      </div>
      <div className="space-y-2 rounded-2xl border border-ink/12 bg-paper p-4">
        <p className="font-extrabold text-ink">Présentation</p>
        <label className="block"><L t="Slogan" /><input className={input} value={f.tagline} onChange={(e) => set("tagline", e.target.value)} /></label>
        <label className="block"><L t="Présentation de l'agence" /><textarea className={`${input} h-28 py-2`} value={f.description} onChange={(e) => set("description", e.target.value)} /></label>
        <label className="block"><L t="Services (séparés par des virgules)" /><input className={input} value={f.services} onChange={(e) => set("services", e.target.value)} placeholder="Transport interurbain, Colis, Voyages organisés" /></label>
      </div>
      {msg?.text && <p className={`rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}
      <button type="button" disabled={busy} onClick={save} className="h-12 w-full rounded-full bg-forest text-sm font-extrabold text-white disabled:opacity-50">Enregistrer ma fiche</button>
    </div>
  );
}
