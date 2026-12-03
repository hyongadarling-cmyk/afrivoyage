"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type TripOpt = { trip: { id: number; departAt: string; priceFcfa: number; status: string }; origin: string; destination: string; plate: string };
type Fleet = { id: number; plate: string };
type City = { id: number; name: string };
export type AgencyVerif = { verificationStatus?: string; verificationNote?: string | null; licenseNumber?: string | null; busRegistrations?: string | null; documentsUrl?: string | null };

const box = "rounded-2xl border border-ink/12 bg-paper p-4";
const input = "h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm";
const btn = "h-11 rounded-full bg-forest px-5 text-sm font-extrabold text-white disabled:opacity-50";
const DAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

const when = (iso: string) => new Date(new Date(iso).getTime() + 3600000).toISOString().slice(5, 16).replace("T", " ");

async function call(action: string, payload: Record<string, unknown>) {
  const response = await fetch("/api/agency", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...payload }) });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: response.ok, data, message: String(data.error ?? data.message ?? "") };
}

function toIsoDate(value: string): string {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value.trim());
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : value.trim();
}

function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const sep = lines[0].includes(";") ? ";" : lines[0].includes("\t") ? "\t" : ",";
  return lines.slice(1).map((line) => {
    const c = line.split(sep).map((x) => x.trim().replace(/^"|"$/g, ""));
    return { origin: c[0], destination: c[1], date: toIsoDate(c[2] ?? ""), time: c[3], durationMin: Number(c[4]), priceFcfa: Number(c[5]), plate: c[6] };
  });
}

export function AgencyTools({ trips, fleet, cities, agency, demo, initialSection }: { trips: TripOpt[]; fleet: Fleet[]; cities: City[]; agency: AgencyVerif; demo: boolean; initialSection?: string }) {
  const router = useRouter();
  const [section, setSection] = useState<"serie" | "guichet" | "retard" | "dossier" | "argent">(["serie", "guichet", "retard", "dossier", "argent"].includes(String(initialSection)) ? (initialSection as "serie") : "serie");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const upcoming = trips.filter((t) => t.trip.status === "scheduled" && new Date(t.trip.departAt).getTime() > Date.now() - 3600000);

  const run = async (action: string, payload: Record<string, unknown>, after?: (data: Record<string, unknown>) => void) => {
    if (demo) return setMsg({ ok: false, text: "Connectez-vous avec un compte agence pour utiliser cet outil." });
    setBusy(true);
    const r = await call(action, payload);
    setBusy(false);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) {
      after?.(r.data);
      router.refresh();
    }
  };

  /* --- séries --- */
  const [rec, setRec] = useState({ vehicleId: fleet[0]?.id ?? 0, originCityId: cities[0]?.id ?? 0, destCityId: cities[1]?.id ?? 0, time: "07:00", durationMin: 300, priceFcfa: 5000, fromDate: new Date().toISOString().slice(0, 10), weeks: 4, days: [1, 2, 3, 4, 5, 6, 0] });
  const [report, setReport] = useState<Array<{ line: number; ok: boolean; message: string }>>([]);

  /* --- guichet --- */
  const [tripId, setTripId] = useState(upcoming[0]?.trip.id ?? 0);
  const [freeSeats, setFreeSeats] = useState<Array<{ label: string; status: string }>>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [pax, setPax] = useState({ name: "", phone: "" });
  const [sales, setSales] = useState<Array<{ sale: { id: number; seatLabel: string; passengerName: string; priceFcfa: number }; departAt: string }>>([]);
  const loadSeats = useCallback(async (id: number) => {
    if (!id || demo) return;
    const r = await fetch(`/api/agency?tool=free-seats&tripId=${id}`).then((x) => x.json()).catch(() => ({}));
    setFreeSeats(r.seats ?? []);
    setPicked([]);
  }, [demo]);
  const loadSales = useCallback(async () => {
    if (demo) return;
    const r = await fetch("/api/agency?tool=counter-sales").then((x) => x.json()).catch(() => ({}));
    setSales(r.sales ?? []);
  }, [demo]);
  useEffect(() => {
    if (section === "guichet") {
      loadSeats(tripId);
      loadSales();
    }
  }, [section, tripId, loadSeats, loadSales]);

  /* --- reversements --- */
  const [money, setMoney] = useState<{ balance: { available: number; pending: number; paid: number }; payouts: Array<{ id: number; amountFcfa: number; reference: string; createdAt: string }> } | null>(null);
  useEffect(() => {
    if (section !== "argent" || demo) return;
    fetch("/api/agency?tool=settlement").then((r) => r.json()).then(setMoney).catch(() => setMoney(null));
  }, [section, demo]);
  const f = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

  /* --- retard --- */
  const [delay, setDelay] = useState({ tripId: upcoming[0]?.trip.id ?? 0, minutes: 30, reason: "" });
  /* --- dossier --- */
  const [doc, setDoc] = useState({ licenseNumber: agency.licenseNumber ?? "", busRegistrations: agency.busRegistrations ?? "", documentsUrl: agency.documentsUrl ?? "" });
  const status = agency.verificationStatus ?? "verifie";

  const tripSelect = (value: number, onChange: (n: number) => void) => (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={input}>
      {upcoming.map((t) => <option key={t.trip.id} value={t.trip.id}>{t.origin} → {t.destination} · {when(t.trip.departAt)} · {t.plate}</option>)}
    </select>
  );
  const citySelect = (value: number, onChange: (n: number) => void) => (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={input}>{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
  );

  return (
    <div className="space-y-4">
      {status !== "verifie" && (
        <div className="rounded-2xl border border-orange/40 bg-orange/10 p-4 text-sm font-bold text-ink">
          {status === "en_attente" ? "Dossier en cours de vérification : vos départs seront visibles des voyageurs dès la validation." : status === "refuse" ? `Dossier refusé${agency.verificationNote ? ` : ${agency.verificationNote}` : ""}. Corrigez-le dans « Dossier ».` : "Vos départs ne sont pas encore visibles des voyageurs : envoyez votre dossier dans « Dossier »."}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {([["serie", "Départs en série"], ["guichet", "Vente guichet"], ["retard", "Retard"], ["dossier", "Dossier agence"], ["argent", "Mes reversements"]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setSection(k); setMsg(null); }} className={`rounded-full px-4 py-2 text-sm font-extrabold ${section === k ? "bg-ink text-white" : "border border-ink/15"}`}>{l}</button>
        ))}
        <Link href="/embarquement" className="rounded-full bg-orange px-4 py-2 text-sm font-extrabold text-white">Embarquement (scan) →</Link>
      </div>
      {msg?.text && <p className={`rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-forest/10 text-forest" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}

      {section === "serie" && (
        <>
          <div className={box}>
            <p className="font-extrabold">Départ récurrent</p>
            <p className="text-xs text-ink-soft">Ex. « tous les jours à 7 h » : jusqu&apos;à 40 départs créés d&apos;un coup (heures du Cameroun).</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="text-xs font-bold">Bus{<select value={rec.vehicleId} onChange={(e) => setRec({ ...rec, vehicleId: Number(e.target.value) })} className={input}>{fleet.map((f) => <option key={f.id} value={f.id}>{f.plate}</option>)}</select>}</label>
              <label className="text-xs font-bold">Heure<input type="time" value={rec.time} onChange={(e) => setRec({ ...rec, time: e.target.value })} className={input} /></label>
              <label className="text-xs font-bold">Départ{citySelect(rec.originCityId, (n) => setRec({ ...rec, originCityId: n }))}</label>
              <label className="text-xs font-bold">Arrivée{citySelect(rec.destCityId, (n) => setRec({ ...rec, destCityId: n }))}</label>
              <label className="text-xs font-bold">Durée (minutes)<input type="number" value={rec.durationMin} onChange={(e) => setRec({ ...rec, durationMin: Number(e.target.value) })} className={input} /></label>
              <label className="text-xs font-bold">Prix (FCFA)<input type="number" value={rec.priceFcfa} onChange={(e) => setRec({ ...rec, priceFcfa: Number(e.target.value) })} className={input} /></label>
              <label className="text-xs font-bold">À partir du<input type="date" value={rec.fromDate} onChange={(e) => setRec({ ...rec, fromDate: e.target.value })} className={input} /></label>
              <label className="text-xs font-bold">Nombre de semaines (1 à 8)<input type="number" min={1} max={8} value={rec.weeks} onChange={(e) => setRec({ ...rec, weeks: Number(e.target.value) })} className={input} /></label>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <button key={d} type="button" onClick={() => setRec({ ...rec, days: rec.days.includes(i) ? rec.days.filter((x) => x !== i) : [...rec.days, i] })} className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${rec.days.includes(i) ? "bg-forest text-white" : "border border-ink/15"}`}>{d}</button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => run("create-recurring", rec)} className={`${btn} mt-4`}>Créer les départs</button>
          </div>
          <div className={box}>
            <p className="font-extrabold">Import par fichier Excel (CSV)</p>
            <p className="text-xs text-ink-soft">Dans Excel : Enregistrer sous → CSV. Colonnes : depart ; arrivee ; date ; heure ; duree_min ; prix ; plaque. Maximum 40 lignes.</p>
            <a href={`data:text/csv;charset=utf-8,${encodeURIComponent("depart;arrivee;date;heure;duree_min;prix;plaque\nDouala;Yaoundé;2026-12-10;07:00;240;5000;" + (fleet[0]?.plate ?? "LT-123-AB") + "\n")}`} download="modele-departs.csv" className="mt-2 inline-block text-xs font-extrabold text-forest underline">Télécharger le modèle</a>
            <input type="file" accept=".csv,text/csv,text/plain" className="mt-3 block w-full text-sm" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const rows = parseCsv(await file.text());
              if (!rows.length) return setMsg({ ok: false, text: "Fichier vide ou illisible." });
              run("import-trips", { rows }, (d) => setReport((d.report as typeof report) ?? []));
              e.target.value = "";
            }} />
            {report.some((r) => !r.ok) && (
              <ul className="mt-3 space-y-1 text-xs">{report.filter((r) => !r.ok).map((r) => <li key={r.line} className="font-bold text-danger">Ligne {r.line} : {r.message}</li>)}</ul>
            )}
          </div>
        </>
      )}

      {section === "guichet" && (
        <div className={box}>
          <p className="font-extrabold">Vente en espèces au guichet</p>
          <p className="text-xs text-ink-soft">Le siège vendu est bloqué dans l&apos;application : impossible de le revendre en ligne.</p>
          <div className="mt-3 space-y-2">
            {tripSelect(tripId, setTripId)}
            <div className="flex flex-wrap gap-1.5">
              {freeSeats.map((s) => (
                <button key={s.label} type="button" disabled={s.status !== "free"} onClick={() => setPicked(picked.includes(s.label) ? picked.filter((x) => x !== s.label) : [...picked, s.label])}
                  className={`h-9 w-11 rounded-lg text-xs font-extrabold ${s.status !== "free" ? "bg-ink/10 text-ink/30" : picked.includes(s.label) ? "bg-orange text-white" : "border border-forest/40 text-forest"}`}>{s.label}</button>
              ))}
            </div>
            <input placeholder="Nom du passager" value={pax.name} onChange={(e) => setPax({ ...pax, name: e.target.value })} className={input} />
            <input placeholder="Téléphone (facultatif)" value={pax.phone} onChange={(e) => setPax({ ...pax, phone: e.target.value })} className={input} />
            <button type="button" disabled={busy || !picked.length} onClick={() => run("counter-sale", { tripId, seatLabels: picked, passengerName: pax.name, passengerPhone: pax.phone }, () => { setPax({ name: "", phone: "" }); loadSeats(tripId); loadSales(); })} className={btn}>Vendre {picked.length || ""} siège(s)</button>
          </div>
          {sales.length > 0 && (
            <ul className="mt-4 divide-y divide-ink/10 text-sm">
              {sales.map(({ sale, departAt }) => (
                <li key={sale.id} className="flex items-center justify-between gap-2 py-2"><span><b>{sale.seatLabel}</b> · {sale.passengerName} <span className="text-xs text-ink-soft">({when(departAt)})</span></span>
                  <button type="button" onClick={() => run("counter-release", { saleId: sale.id }, () => { loadSeats(tripId); loadSales(); })} className="text-xs font-extrabold text-danger">Annuler</button></li>
              ))}
            </ul>
          )}
        </div>
      )}

      {section === "retard" && (
        <div className={box}>
          <p className="font-extrabold">Signaler un retard</p>
          <p className="text-xs text-ink-soft">Décale l&apos;heure du départ et prévient tous les voyageurs (message dans l&apos;app, et SMS/WhatsApp si activés).</p>
          <div className="mt-3 space-y-2">
            {tripSelect(delay.tripId, (n) => setDelay({ ...delay, tripId: n }))}
            <input type="number" value={delay.minutes} onChange={(e) => setDelay({ ...delay, minutes: Number(e.target.value) })} className={input} aria-label="Minutes de retard" />
            <input placeholder="Motif (facultatif)" value={delay.reason} onChange={(e) => setDelay({ ...delay, reason: e.target.value })} className={input} />
            <button type="button" disabled={busy} onClick={() => run("delay-trip", delay)} className={btn}>Prévenir les voyageurs</button>
          </div>
        </div>
      )}

      {section === "argent" && (
        <div className={box}>
          <p className="font-extrabold">Ventes en ligne à vous reverser</p>
          <p className="text-xs text-ink-soft">Prix payé par les voyageurs, moins l&apos;assurance et la commission AfriVoyage (5 %). Une vente devient disponible après le départ. Les ventes au guichet en espèces vous appartiennent déjà.</p>
          {money ? (
            <>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {([["Disponible", money.balance.available], ["Départs à venir", money.balance.pending], ["Déjà reçu", money.balance.paid]] as const).map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-white p-3"><p className="text-[11px] font-bold text-ink-soft">{l}</p><p className="mt-1 text-sm font-extrabold text-ink">{f(v)}</p></div>
                ))}
              </div>
              <ul className="mt-3 divide-y divide-ink/10 text-sm">
                {money.payouts.map((p) => <li key={p.id} className="flex justify-between gap-2 py-2"><span>{new Date(p.createdAt).toLocaleDateString("fr-FR")} · réf. {p.reference}</span><b>{f(p.amountFcfa)}</b></li>)}
                {!money.payouts.length && <li className="py-2 text-ink-soft">Aucun virement pour le moment.</li>}
              </ul>
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">{demo ? "Connectez-vous avec un compte agence." : "Chargement…"}</p>
          )}
        </div>
      )}

      {section === "dossier" && (
        <div className={box}>
          <p className="font-extrabold">Dossier de vérification</p>
          <p className="text-xs text-ink-soft">Licence de transport et immatriculation des bus : c&apos;est ce qui permet aux voyageurs de vous faire confiance. Statut actuel : <b>{status}</b>.</p>
          <div className="mt-3 space-y-2">
            <input placeholder="Numéro de licence de transport" value={doc.licenseNumber} onChange={(e) => setDoc({ ...doc, licenseNumber: e.target.value })} className={input} />
            <textarea placeholder="Immatriculations des bus (une par ligne)" value={doc.busRegistrations} onChange={(e) => setDoc({ ...doc, busRegistrations: e.target.value })} className={`${input} h-24 py-2`} />
            <input placeholder="Lien vers vos documents (Drive, WhatsApp, photo…)" value={doc.documentsUrl} onChange={(e) => setDoc({ ...doc, documentsUrl: e.target.value })} className={input} />
            <button type="button" disabled={busy || status === "verifie"} onClick={() => run("submit-documents", doc)} className={btn}>Envoyer pour vérification</button>
          </div>
        </div>
      )}
    </div>
  );
}
