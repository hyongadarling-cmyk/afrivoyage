"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { fcfa } from "@/lib/utils";

type Agency = { name: string; tagline: string | null; city: string | null; initials?: string; color?: string; description?: string | null };
type Bus = { id: number; label: string; category: string; plate: string; capacity: number; columns: number; driverName: string | null };
type TripRow = { trip: { id: number; departAt: string; priceFcfa: number; status: string }; origin: string; destination: string; vehicleLabel: string };

const field = "h-11 w-full min-w-0 rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange";
const labelCls = "mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-soft";
const card = "rounded-[26px] border border-ink/12 bg-paper p-5 sm:p-6";
const btn = "h-11 rounded-xl bg-ink px-5 font-display text-sm font-extrabold text-paper disabled:opacity-50";

export function AgencySettings({ agency, fleet, trips }: { agency: Agency; fleet: Bus[]; trips: TripRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [profile, setProfile] = useState({
    name: agency.name,
    tagline: agency.tagline ?? "",
    city: agency.city ?? "",
    description: agency.description ?? "",
    initials: agency.initials ?? "",
    color: agency.color ?? "#FF6E00",
  });
  const blank = { label: "", category: "VIP", plate: "", capacity: "45", columns: "4", driverName: "", driverPhone: "" };
  const [newBus, setNewBus] = useState(blank);
  const [edits, setEdits] = useState<Record<number, Bus>>({});
  const [prices, setPrices] = useState<Record<number, string>>({});

  async function call(payload: Record<string, unknown>) {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/agency/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setNote({ ok: res.ok, text: res.ok ? data.message ?? "Enregistré." : data.error ?? "Action impossible." });
      if (res.ok) router.refresh();
      return res.ok;
    } catch {
      setNote({ ok: false, text: "Connexion perdue, réessayez." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const upcoming = trips.filter((t) => t.trip.status === "scheduled" && new Date(t.trip.departAt).getTime() > Date.now());

  return (
    <div className="space-y-6">
      {note && (
        <p className={`rounded-2xl p-3 text-center text-sm font-bold ${note.ok ? "bg-forest/10 text-forest" : "bg-danger/10 text-danger"}`}>{note.text}</p>
      )}

      <section className={card}>
        <h2 className="font-display text-lg font-extrabold">Informations de l&apos;agence</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block"><span className={labelCls}>Nom</span>
            <input className={field} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label>
          <label className="block"><span className={labelCls}>Ville du siège</span>
            <input className={field} value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} /></label>
          <label className="block sm:col-span-2"><span className={labelCls}>Slogan</span>
            <input className={field} value={profile.tagline} onChange={(e) => setProfile({ ...profile, tagline: e.target.value })} /></label>
          <label className="block sm:col-span-2"><span className={labelCls}>Présentation</span>
            <textarea rows={4} className={`${field} h-auto py-2.5`} value={profile.description} onChange={(e) => setProfile({ ...profile, description: e.target.value })} /></label>
          <label className="block"><span className={labelCls}>Initiales du logo</span>
            <input maxLength={4} className={field} value={profile.initials} onChange={(e) => setProfile({ ...profile, initials: e.target.value })} /></label>
          <label className="block"><span className={labelCls}>Couleur</span>
            <input type="color" className={`${field} p-1`} value={profile.color} onChange={(e) => setProfile({ ...profile, color: e.target.value })} /></label>
        </div>
        <button type="button" disabled={busy} className={`${btn} mt-5`} onClick={() => call({ action: "update-profile", ...profile })}>
          Enregistrer les informations
        </button>
      </section>

      <section className={card}>
        <h2 className="font-display text-lg font-extrabold">Mes bus et leurs places</h2>
        <p className="mt-1 text-sm text-ink-soft">Le nombre de places s&apos;applique aux trajets que vous créez ensuite. Les départs déjà publiés gardent leur plan de bus.</p>
        <div className="mt-4 space-y-4">
          {fleet.map((bus) => {
            const v = edits[bus.id] ?? bus;
            const set = (patch: Partial<Bus>) => setEdits({ ...edits, [bus.id]: { ...v, ...patch } });
            return (
              <div key={bus.id} className="rounded-2xl border border-ink/10 bg-sand/40 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block"><span className={labelCls}>Nom du bus</span><input className={field} value={v.label} onChange={(e) => set({ label: e.target.value })} /></label>
                  <label className="block"><span className={labelCls}>Plaque</span><input className={field} value={v.plate} onChange={(e) => set({ plate: e.target.value })} /></label>
                  <label className="block"><span className={labelCls}>Catégorie</span>
                    <select className={field} value={v.category} onChange={(e) => set({ category: e.target.value })}>
                      {["VIP", "Classique", "Premium", "Minibus"].map((c) => <option key={c}>{c}</option>)}
                    </select></label>
                  <label className="block"><span className={labelCls}>Chauffeur</span><input className={field} value={v.driverName ?? ""} onChange={(e) => set({ driverName: e.target.value })} /></label>
                  <label className="block"><span className={labelCls}>Nombre de places</span><input type="number" min={8} max={80} className={field} value={v.capacity} onChange={(e) => set({ capacity: Number(e.target.value) })} /></label>
                  <label className="block"><span className={labelCls}>Places par rangée</span><input type="number" min={2} max={5} className={field} value={v.columns} onChange={(e) => set({ columns: Number(e.target.value) })} /></label>
                </div>
                <button type="button" disabled={busy} className={`${btn} mt-3`} onClick={() => call({ action: "update-vehicle", ...v, id: bus.id })}>Enregistrer ce bus</button>
              </div>
            );
          })}
          <div className="rounded-2xl border border-dashed border-orange/50 p-4">
            <p className="font-display text-sm font-extrabold">Ajouter un bus</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block"><span className={labelCls}>Nom du bus</span><input className={field} value={newBus.label} onChange={(e) => setNewBus({ ...newBus, label: e.target.value })} /></label>
              <label className="block"><span className={labelCls}>Plaque</span><input className={field} value={newBus.plate} onChange={(e) => setNewBus({ ...newBus, plate: e.target.value })} /></label>
              <label className="block"><span className={labelCls}>Chauffeur</span><input className={field} value={newBus.driverName} onChange={(e) => setNewBus({ ...newBus, driverName: e.target.value })} /></label>
              <label className="block"><span className={labelCls}>Téléphone chauffeur</span><input className={field} value={newBus.driverPhone} onChange={(e) => setNewBus({ ...newBus, driverPhone: e.target.value })} /></label>
              <label className="block"><span className={labelCls}>Nombre de places</span><input type="number" min={8} max={80} className={field} value={newBus.capacity} onChange={(e) => setNewBus({ ...newBus, capacity: e.target.value })} /></label>
              <label className="block"><span className={labelCls}>Places par rangée</span><input type="number" min={2} max={5} className={field} value={newBus.columns} onChange={(e) => setNewBus({ ...newBus, columns: e.target.value })} /></label>
            </div>
            <button type="button" disabled={busy} className={`${btn} mt-3`} onClick={async () => { if (await call({ action: "add-vehicle", ...newBus })) setNewBus(blank); }}>Ajouter ce bus</button>
          </div>
        </div>
      </section>

      <section className={card}>
        <h2 className="font-display text-lg font-extrabold">Prix des départs à venir</h2>
        <div className="mt-4 space-y-3">
          {upcoming.length === 0 && <p className="text-sm text-ink-soft">Aucun départ à venir. Créez un trajet dans « Trajets &amp; bus ».</p>}
          {upcoming.map((t) => (
            <div key={t.trip.id} className="rounded-2xl border border-ink/10 bg-sand/40 p-4">
              <p className="truncate font-display text-sm font-extrabold">{t.origin} → {t.destination}</p>
              <p className="text-xs text-ink-soft">
                {new Date(t.trip.departAt).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {t.vehicleLabel} · actuel {fcfa(t.trip.priceFcfa)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input type="number" min={500} className={`${field} !w-32`} value={prices[t.trip.id] ?? String(t.trip.priceFcfa)} onChange={(e) => setPrices({ ...prices, [t.trip.id]: e.target.value })} />
                <button type="button" disabled={busy} className={btn} onClick={() => call({ action: "update-trip", id: t.trip.id, priceFcfa: Number(prices[t.trip.id] ?? t.trip.priceFcfa) })}>Changer le prix</button>
                <button type="button" disabled={busy} className="h-11 rounded-xl border border-danger/40 px-4 text-sm font-extrabold text-danger disabled:opacity-50"
                  onClick={() => { if (window.confirm("Annuler ce départ ?")) call({ action: "update-trip", id: t.trip.id, cancel: true }); }}>Annuler le départ</button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
