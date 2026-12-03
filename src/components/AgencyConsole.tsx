"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AgencyTools, type AgencyVerif } from "@/components/AgencyTools";
import {
  AlertIcon,
  BellIcon,
  BusIcon,
  CameraIcon,
  ChatIcon,
  CheckIcon,
  ChevronIcon,
  GaugeIcon,
  LockIcon,
  PinIcon,
  QrIcon,
  ShieldIcon,
  SparkIcon,
  StarIcon,
  TrophyIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/Icons";
import type { PlanOption } from "@/components/PartnerMarket";
import { AgencySettings } from "@/components/AgencySettings";
import { NetworkHub } from "@/components/NetworkHub";
import { cn, durationLabel, fcfa, fmtDayShort, fmtTime, scoreColor, toInputDate } from "@/lib/utils";

export type ConsoleData = {
  agency: {
    id: number;
    name: string;
    slug: string;
    initials: string;
    color: string;
    certified: boolean;
    cautionFcfa: number;
    rating: number;
    reviewCount: number;
    punctuality: number;
    safety: number;
    satisfaction: number;
    speedAlerts: number;
    boostLevel: number;
    monthlyRank: number | null;
    tagline: string | null;
    city: string | null;
    subscriptionPlan?: string | null;
    subscriptionStatus?: string | null;
    subscriptionRenewalAt?: string | null;
    logoStyle?: string | null;
    coverUrl?: string | null;
  };
  fleet: Array<{
    id: number;
    label: string;
    category: string;
    plate: string;
    capacity: number;
    columns: number;
    amenities: string[];
    driverName: string | null;
    driverRating: number;
    driverTrips: number;
    driverSince: string | null;
    fatigueAlerts: number;
  }>;
  trips: Array<{
    trip: { id: number; departAt: string; arriveAt: string; priceFcfa: number; status: string; safetyScore: number };
    origin: string;
    destination: string;
    vehicleLabel: string;
    plate: string;
    driver: string | null;
    zones: Record<string, { free: number; total: number; closed: boolean }>;
  }>;
  reservations: Array<{
    booking: {
      id: number;
      ref: string;
      status: string;
      seatsCount: number;
      seatLabels: string[];
      totalFcfa: number;
      commissionFcfa: number;
      passengerName: string;
      passengerPhone: string | null;
      createdAt: string;
    };
    tripId: number;
    departAt: string;
    origin: string;
    destination: string;
    userName: string;
    payment: { method: string; status: string; transactionRef: string } | null;
  }>;
  alerts: Array<{
    id: number;
    type: string;
    severity: string;
    location: string | null;
    speedKmh: number | null;
    resolved: boolean;
    at: string;
    vehiclePlate: string | null;
  }>;
  blacklist: Array<{ id: number; passengerName: string; passengerPhone: string; reason: string; shared: boolean }>;
  reviews: Array<{ id: number; authorName: string; rating: number; comment: string | null; createdAt: string }>;
  stats: {
    soldTickets: number;
    revenue: number;
    commission: number;
    capacity: number;
    fillRate: number;
    confirmed: number;
    pending: number;
    cancelled: number;
  };
  subscriptions?: Array<{
    id: number;
    plan: string;
    amount: number;
    status: string;
    method: string;
    transactionRef: string;
    startedAt: string;
    renewsAt: string | null;
    perks: string[];
  }>;
  branches?: Array<{
    id: number;
    name: string;
    city: string;
    zone: string;
    kind: string;
    address: string | null;
    phone: string | null;
    hours: string;
    counters: number;
    isMain: boolean;
    lat: number | null;
    lng: number | null;
  }>;
  events?: Array<{
    id: number;
    title: string;
    city: string;
    venue: string | null;
    startsAt: string;
    priceFcfa: number;
    seatsTotal: number;
    seatsSold: number;
  }>;
};

const TABS = [
  { key: "dashboard", label: "Tableau de bord", icon: GaugeIcon },
  { key: "trips", label: "Trajets & bus", icon: BusIcon },
  { key: "bookings", label: "Réservations", icon: UsersIcon },
  { key: "scan", label: "Scanner QR", icon: QrIcon },
  { key: "safety", label: "Sécurité chauffeurs", icon: ShieldIcon },
  { key: "trust", label: "Liste noire & avis", icon: LockIcon },
  { key: "billing", label: "Abonnement & boost", icon: WalletIcon },
  { key: "events", label: "Événements", icon: BellIcon },
  { key: "tools", label: "Séries, guichet, dossier", icon: SparkIcon },
  { key: "branches", label: "Guichets & zones", icon: PinIcon },
  { key: "network", label: "Réseau & chat", icon: ChatIcon },
  { key: "settings", label: "Mon agence", icon: SparkIcon },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function AgencyConsole({
  data,
  cities,
  demo,
  plans,
  initialTab,
  initialSection,
}: {
  data: ConsoleData;
  cities: Array<{ id: number; name: string }>;
  demo: boolean;
  plans: PlanOption[];
  initialTab?: string;
  initialSection?: string;
}) {
  const [tab, setTab] = useState<TabKey>((TABS.some((t) => t.key === initialTab) ? initialTab : "dashboard") as TabKey);
  const [billingMethod, setBillingMethod] = useState("mtn");
  const [billingBusy, setBillingBusy] = useState<string | null>(null);
  const [branchForm, setBranchForm] = useState({
    city: cities[0]?.name ?? "Douala",
    zone: "",
    kind: "guichet",
    address: "",
    phone: "",
    hours: "05:00 – 21:00",
    counters: "2",
  });
  const [hoods, setHoods] = useState<string[]>([]);
  useEffect(() => {
    if (demo) return;
    let cancelled = false;
    fetch(`/api/agency?tool=hoods&city=${encodeURIComponent(branchForm.city)}`)
      .then((r) => r.json())
      .then((d) => !cancelled && setHoods(d.hoods ?? []))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [branchForm.city, demo]);
  const [eventForm, setEventForm] = useState({
    title: "",
    city: cities[0]?.name ?? "Douala",
    venue: "",
    date: toInputDate(new Date(Date.now() + 14 * 86400000)),
    time: "19:00",
    priceFcfa: "10000",
    seatsTotal: "60",
    description: "",
  });
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  /* ---- scan QR ---- */
  const [code, setCode] = useState("");
  const [scanResult, setScanResult] = useState<null | {
    ok: boolean;
    passengerName?: string;
    seatLabel?: string;
    selfieRef?: string | null;
    priorityBoarding?: boolean;
    departAt?: string;
    message?: string;
  }>(null);
  const [scanning, setScanning] = useState(false);

  /* ---- create trip ---- */
  const [tripForm, setTripForm] = useState({
    vehicleId: data.fleet[0]?.id ?? 0,
    originCityId: cities[0]?.id ?? 0,
    destCityId: cities[1]?.id ?? 0,
    date: toInputDate(new Date(Date.now() + 2 * 86400000)),
    departTime: "06:30",
    durationMin: "255",
    priceFcfa: "12000",
    distanceKm: "243",
  });

  /* ---- blacklist ---- */
  const [blackForm, setBlackForm] = useState({ passengerName: "", passengerPhone: "", reason: "" });

  async function post(payload: Record<string, unknown>) {
    setBusy(true);
    setFeedback(null);
    const response = await fetch("/api/agency", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    setBusy(false);
    if (!response.ok) {
      setFeedback({ tone: "error", text: result.error ?? "Action impossible." });
      return null;
    }
    router.refresh();
    return result;
  }

  const demand = useMemo(() => {
    const map = new Map<string, { corridor: string; seats: number; sold: number; departures: number }>();
    data.trips.forEach((entry) => {
      const key = `${entry.origin} → ${entry.destination}`;
      const total = Object.values(entry.zones).reduce((sum, z) => sum + z.total, 0);
      const free = Object.values(entry.zones).reduce((sum, z) => sum + z.free, 0);
      const current = map.get(key) ?? { corridor: key, seats: 0, sold: 0, departures: 0 };
      current.seats += total;
      current.sold += total - free;
      current.departures += 1;
      map.set(key, current);
    });
    return [...map.values()].sort((a, b) => b.sold / Math.max(1, b.seats) - a.sold / Math.max(1, a.seats));
  }, [data.trips]);

  const maxFill = Math.max(1, ...demand.map((d) => Math.round((d.sold / Math.max(1, d.seats)) * 100)));

  return (
    <div className="space-y-6">
      {demo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold/12 px-5 py-3.5">
          <p className="text-sm font-semibold text-ink-soft">
            <strong className="text-ink">Mode démonstration</strong> — console de {data.agency.name} en lecture. Pour
            créer un trajet ou valider un billet, connectez-vous avec{" "}
            <span className="font-mono font-bold text-ink">contact@general-express.cm</span> /{" "}
            <span className="font-mono font-bold text-ink">agence1234</span>.
          </p>
          <Link
            href="/connexion?mode=agency"
            className="rounded-full bg-ink px-4 py-2 font-display text-xs font-extrabold text-paper transition hover:bg-forest"
          >
            Se connecter
          </Link>
        </div>
      )}

      {/* entête agence */}
      <div className="overflow-hidden rounded-[28px] border border-ink/12 bg-paper">
        <div className="h-2 w-full" style={{ backgroundColor: data.agency.color }} />
        <div className="flex flex-wrap items-start justify-between gap-5 p-6">
          <div className="flex items-start gap-4">
            <span
              className="grid h-14 w-14 place-items-center rounded-2xl font-display text-lg font-extrabold text-paper"
              style={{ backgroundColor: data.agency.color }}
            >
              {data.agency.initials}
            </span>
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight">{data.agency.name}</h1>
              <p className="mt-1 text-sm text-ink-soft">{data.agency.tagline}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 rounded-full bg-clay px-2.5 py-1">
                  <StarIcon className="h-3.5 w-3.5 text-gold" /> {data.agency.rating.toFixed(1)} · {data.agency.reviewCount} avis
                </span>
                <span className="rounded-full bg-clay px-2.5 py-1">Rang {data.agency.monthlyRank ?? "–"} du mois</span>
                <span className="rounded-full bg-clay px-2.5 py-1">Caution {fcfa(data.agency.cautionFcfa)}</span>
                <span className="rounded-full bg-clay px-2.5 py-1">Boost recherche niveau {data.agency.boostLevel}</span>
                {data.agency.certified ? (
                  <span className="rounded-full bg-forest/12 px-2.5 py-1 text-forest">🏅 Agence certifiée</span>
                ) : (
                  <span className="rounded-full bg-danger/12 px-2.5 py-1 text-danger">
                    Badge suspendu · {data.agency.speedAlerts} alertes vitesse
                  </span>
                )}
              </div>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-center">
            <MiniStat label="Ponctualité" value={`${data.agency.punctuality}%`} tone={data.agency.punctuality} />
            <MiniStat label="Sécurité" value={`${data.agency.safety}%`} tone={data.agency.safety} />
            <MiniStat label="Satisfaction" value={`${data.agency.satisfaction}%`} tone={data.agency.satisfaction} />
          </dl>
        </div>
      </div>

      {/* onglets */}
      <div className="thin-scroll -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 font-display text-xs font-extrabold transition",
              tab === item.key
                ? "border-ink bg-ink text-paper"
                : "border-ink/12 bg-paper text-ink-soft hover:border-orange hover:text-ember",
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      {feedback && (
        <p
          className={cn(
            "flex items-start gap-2 rounded-2xl border p-3.5 text-sm font-semibold",
            feedback.tone === "ok" ? "border-forest/30 bg-forest/8 text-forest" : "border-danger/30 bg-danger/8 text-danger",
          )}
        >
          {feedback.tone === "ok" ? <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />}
          {feedback.text}
        </p>
      )}

      {/* ------------------------------ DASHBOARD ---------------------- */}
      {tab === "network" && <NetworkHub branches={data.branches ?? []} agencyName={data.agency.name} />}
      {tab === "tools" && <AgencyTools trips={data.trips} fleet={data.fleet} cities={cities} agency={data.agency as unknown as AgencyVerif} demo={demo} initialSection={initialSection} />}
      {tab === "settings" && <AgencySettings agency={data.agency} fleet={data.fleet} trips={data.trips} />}

      {tab === "dashboard" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi icon={<WalletIcon className="h-5 w-5" />} value={fcfa(data.stats.revenue)} label="Recettes nettes" hint="Après commission plateforme" />
            <Kpi icon={<UsersIcon className="h-5 w-5" />} value={String(data.stats.soldTickets)} label="Tickets vendus" hint={`${data.stats.confirmed} confirmés · ${data.stats.pending} en attente`} />
            <Kpi icon={<GaugeIcon className="h-5 w-5" />} value={`${data.stats.fillRate}%`} label="Taux de remplissage" hint={`${data.stats.soldTickets}/${data.stats.capacity} places sur 40 départs`} tone />
            <Kpi icon={<TrophyIcon className="h-5 w-5" />} value={fcfa(data.stats.commission)} label="Commission AfriVoyage" hint="5 % du volume, reversée à la plateforme" />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_.6fr]">
            <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold">Recettes & remplissage</h2>
                <p className="text-xs font-semibold text-ink-soft">6 derniers mois · base {fcfa(data.stats.revenue)}</p>
              </div>
              <div className="mt-5 flex h-40 items-end gap-3">
                {[0.42, 0.58, 0.51, 0.74, 0.86, 1].map((factor, index) => {
                  const label = new Date();
                  label.setMonth(label.getMonth() - (5 - index));
                  return (
                    <div key={index} className="flex flex-1 flex-col items-center gap-2">
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className="w-full rounded-t-lg bg-gradient-to-t from-forest to-orange transition-all duration-1000"
                          style={{ height: `${Math.max(8, factor * 100)}%` }}
                          title={`${fcfa(Math.round(data.stats.revenue * factor))}`}
                        />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                        {label.toLocaleDateString("fr-FR", { month: "short" })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[26px] border border-ink/12 bg-ink p-6 text-sand">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold">
                <SparkIcon className="h-4 w-4" /> Abonnement en cours
              </p>
              <p className="mt-3 font-display text-2xl font-extrabold capitalize text-paper">
                {data.agency.subscriptionPlan ?? "essentiel"}
              </p>
              <p className="mt-1.5 text-sm text-sand/65">
                Statut : {data.agency.subscriptionStatus ?? "aucun"} · boost recherche niveau {data.agency.boostLevel}
              </p>
              <p className="mt-4 text-xs leading-relaxed text-sand/55">
                Le plan Pro ajoute les alertes de conduite en temps réel, le co-voiturage inter-agences et les statistiques
                de demande par corridor. Le plan Réseau ajoute l'API partenaires et la publicité géolocalisée à
                destination.
              </p>
              <button
                type="button"
                onClick={() => setTab("billing")}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-orange px-4 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-ember"
              >
                Gérer mon abonnement <ChevronIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
            <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
              <h2 className="font-display text-lg font-extrabold">Trajets les plus demandés</h2>
              <p className="mt-1 text-sm text-ink-soft">Base de planification des horaires : remplissage moyen par corridor sur les 6 prochains jours.</p>
              <ul className="mt-5 space-y-3.5">
                {demand.slice(0, 6).map((item) => {
                  const pct = Math.round((item.sold / Math.max(1, item.seats)) * 100);
                  return (
                    <li key={item.corridor}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-semibold">{item.corridor}</span>
                        <span className="font-display text-xs font-extrabold" style={{ color: scoreColor(pct) }}>
                          {pct}% · {item.departures} départs
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/8">
                        <div
                          className="h-full rounded-full transition-all duration-1000"
                          style={{ width: `${(pct / maxFill) * 100}%`, backgroundColor: scoreColor(pct) }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
              <h2 className="font-display text-lg font-extrabold">Prochains départs</h2>
              <ul className="mt-4 space-y-3">
                {data.trips
                  .slice()
                  .sort((a, b) => new Date(a.trip.departAt).getTime() - new Date(b.trip.departAt).getTime())
                  .slice(0, 6)
                  .map((entry) => {
                    const total = Object.values(entry.zones).reduce((sum, z) => sum + z.total, 0);
                    const free = Object.values(entry.zones).reduce((sum, z) => sum + z.free, 0);
                    const pct = total ? Math.round(((total - free) / total) * 100) : 0;
                    return (
                      <li key={entry.trip.id} className="rounded-2xl border border-ink/10 bg-sand/40 p-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-bold">
                            {fmtTime(entry.trip.departAt)} · {entry.origin} → {entry.destination}
                          </p>
                          <span className="font-display text-xs font-extrabold" style={{ color: scoreColor(pct) }}>
                            {pct}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-ink-soft">
                          {fmtDayShort(entry.trip.departAt)} · {entry.vehicleLabel} · {entry.plate} · {fcfa(entry.trip.priceFcfa)}
                        </p>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
                          <div className="h-full rounded-full bg-forest transition-all duration-700" style={{ width: `${Math.max(3, pct)}%` }} />
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ TRAJETS & BUS ------------------ */}
      {tab === "trips" && (
        <div className="grid gap-6 lg:grid-cols-[.95fr_1.05fr] lg:items-start">
          <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
            <h2 className="font-display text-lg font-extrabold">Créer un départ</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Le plan de sièges par zone est généré automatiquement à partir du bus choisi. Anti-surréservation actif dès
              la publication.
            </p>
            <form
              className="mt-5 grid gap-4"
              onSubmit={async (event) => {
                event.preventDefault();
                const departAt = new Date(`${tripForm.date}T${tripForm.departTime}:00`);
                const arriveAt = new Date(departAt.getTime() + Number(tripForm.durationMin) * 60000);
                const result = await post({
                  action: "create-trip",
                  vehicleId: tripForm.vehicleId,
                  originCityId: tripForm.originCityId,
                  destCityId: tripForm.destCityId,
                  departAt: departAt.toISOString(),
                  arriveAt: arriveAt.toISOString(),
                  priceFcfa: Number(tripForm.priceFcfa),
                  distanceKm: Number(tripForm.distanceKm),
                });
                if (result) {
                  setFeedback({
                    tone: "ok",
                    text: `Départ publié : ${result.seats} sièges créés, score sécurité prédictif ${result.safetyScore}/100.`,
                  });
                }
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Bus" value={String(tripForm.vehicleId)} onChange={(v) => setTripForm({ ...tripForm, vehicleId: Number(v) })}
                  options={data.fleet.map((vehicle) => ({ value: String(vehicle.id), label: `${vehicle.label} · ${vehicle.plate} (${vehicle.capacity} pl.)` }))} />
                <Select label="Prix par passager (FCFA)" value={tripForm.priceFcfa} onChange={(v) => setTripForm({ ...tripForm, priceFcfa: v })}
                  options={[5000, 7000, 8000, 11000, 12000, 13000, 16000, 32000].map((p) => ({ value: String(p), label: fcfa(p) }))} />
                <Select label="Origine" value={String(tripForm.originCityId)} onChange={(v) => setTripForm({ ...tripForm, originCityId: Number(v) })}
                  options={cities.map((c) => ({ value: String(c.id), label: c.name }))} />
                <Select label="Destination" value={String(tripForm.destCityId)} onChange={(v) => setTripForm({ ...tripForm, destCityId: Number(v) })}
                  options={cities.map((c) => ({ value: String(c.id), label: c.name }))} />
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Date</span>
                  <input type="date" value={tripForm.date} min={toInputDate(new Date())}
                    onChange={(event) => setTripForm({ ...tripForm, date: event.target.value })}
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange" />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Heure de départ</span>
                  <input type="time" value={tripForm.departTime}
                    onChange={(event) => setTripForm({ ...tripForm, departTime: event.target.value })}
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange" />
                </label>
                <Select label="Durée estimée" value={tripForm.durationMin} onChange={(v) => setTripForm({ ...tripForm, durationMin: v })}
                  options={[
                    { value: "120", label: "2 h 00" },
                    { value: "195", label: "3 h 15" },
                    { value: "255", label: "4 h 15" },
                    { value: "285", label: "4 h 45" },
                    { value: "390", label: "6 h 30" },
                    { value: "720", label: "12 h 00" },
                  ]} />
                <Select label="Distance" value={tripForm.distanceKm} onChange={(v) => setTripForm({ ...tripForm, distanceKm: v })}
                  options={[92, 165, 243, 253, 300, 330, 350, 750].map((d) => ({ value: String(d), label: `${d} km` }))} />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="mt-2 inline-flex items-center gap-2 rounded-full bg-orange px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember disabled:opacity-60"
              >
                Publier le départ <ChevronIcon className="h-4 w-4" />
              </button>
            </form>
          </div>

          <div className="space-y-6">
            <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
              <h2 className="font-display text-lg font-extrabold">Flotte & chauffeurs</h2>
              <ul className="mt-4 space-y-3">
                {data.fleet.map((vehicle) => (
                  <li key={vehicle.id} className="rounded-2xl border border-ink/10 bg-sand/40 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-sm font-extrabold">{vehicle.label}</p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {vehicle.category} · {vehicle.capacity} places · {vehicle.columns} colonnes · {vehicle.plate}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide",
                          vehicle.fatigueAlerts > 2 ? "bg-danger/12 text-danger" : "bg-forest/12 text-forest",
                        )}
                      >
                        {vehicle.fatigueAlerts} alerte(s) fatigue
                      </span>
                    </div>
                    <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-ink-soft">
                      <CameraIcon className="h-4 w-4 text-forest" />
                      {vehicle.driverName} · note {vehicle.driverRating.toFixed(1)} · {vehicle.driverTrips} trajets · depuis {vehicle.driverSince}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {vehicle.amenities.map((amenity) => (
                        <span key={amenity} className="rounded-full bg-clay/70 px-2 py-0.5 text-[10px] font-bold text-ink-soft">
                          {amenity}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
              <h2 className="font-display text-lg font-extrabold">Départs publiés ({data.trips.length})</h2>
              <div className="thin-scroll mt-4 max-h-[420px] overflow-y-auto pr-1">
                <ul className="space-y-2.5">
                  {data.trips.map((entry) => {
                    const total = Object.values(entry.zones).reduce((sum, z) => sum + z.total, 0);
                    const free = Object.values(entry.zones).reduce((sum, z) => sum + z.free, 0);
                    return (
                      <li key={entry.trip.id} className="rounded-2xl border border-ink/10 bg-sand/40 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-bold">
                            {fmtDayShort(entry.trip.departAt)} {fmtTime(entry.trip.departAt)} · {entry.origin} → {entry.destination}
                          </p>
                          <p className="font-display text-xs font-extrabold text-forest">
                            {total - free}/{total} vendus · {fcfa(entry.trip.priceFcfa)}
                          </p>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {["avant", "milieu", "arriere"].map((zone) => {
                            const zoneData = entry.zones[zone];
                            if (!zoneData) return null;
                            return (
                              <span
                                key={zone}
                                className={cn(
                                  "rounded-lg px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide",
                                  zoneData.closed ? "bg-danger/12 text-danger" : "bg-paper text-ink-soft",
                                )}
                              >
                                {zone} {zoneData.free}/{zoneData.total}
                              </span>
                            );
                          })}
                        </div>
                        <p className="mt-2 text-[11px] text-ink-soft">
                          {entry.vehicleLabel} · {entry.plate} · {entry.driver} · arrivée {fmtTime(entry.trip.arriveAt)} (
                          {durationLabel(entry.trip.departAt, entry.trip.arriveAt)})
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ RÉSERVATIONS ------------------- */}
      {tab === "bookings" && (
        <div className="overflow-hidden rounded-[26px] border border-ink/12 bg-paper">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 px-6 py-4">
            <h2 className="font-display text-lg font-extrabold">Réservations reçues ({data.reservations.length})</h2>
            <p className="text-xs font-semibold text-ink-soft">
              {data.stats.confirmed} payées · {data.stats.pending} en attente · {data.stats.cancelled} annulées
            </p>
          </div>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-clay/40 text-[10px] uppercase tracking-[0.14em] text-ink-soft">
                <tr>
                  <th className="px-5 py-3 font-extrabold">Référence</th>
                  <th className="px-4 py-3 font-extrabold">Passager</th>
                  <th className="px-4 py-3 font-extrabold">Trajet</th>
                  <th className="px-4 py-3 font-extrabold">Sièges</th>
                  <th className="px-4 py-3 font-extrabold">Montant</th>
                  <th className="px-4 py-3 font-extrabold">Paiement</th>
                  <th className="px-5 py-3 font-extrabold">Statut</th>
                </tr>
              </thead>
              <tbody>
                {data.reservations.map((row) => (
                  <tr key={row.booking.id} className="border-t border-ink/6 transition hover:bg-sand/60">
                    <td className="px-5 py-3.5 font-mono text-xs">{row.booking.ref}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold">{row.booking.passengerName}</p>
                      <p className="text-[11px] text-ink-soft">{row.booking.passengerPhone ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold">{row.origin} → {row.destination}</p>
                      <p className="text-[11px] text-ink-soft">{fmtDayShort(row.departAt)} {fmtTime(row.departAt)}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">{row.booking.seatLabels.join(", ")}</td>
                    <td className="px-4 py-3.5 font-display font-extrabold">{fcfa(row.booking.totalFcfa)}</td>
                    <td className="px-4 py-3.5 text-xs">
                      {row.payment ? (
                        <span className={cn(row.payment.status === "success" ? "text-forest" : "text-danger")}>
                          {row.payment.method.toUpperCase()} · {row.payment.transactionRef}
                        </span>
                      ) : (
                        <span className="text-ink-soft">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide",
                          row.booking.status === "confirmed" || row.booking.status === "completed"
                            ? "bg-forest/12 text-forest"
                            : row.booking.status === "cancelled"
                              ? "bg-danger/12 text-danger"
                              : "bg-gold/20 text-[#8a5c11]",
                        )}
                      >
                        {row.booking.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {data.reservations.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-sm text-ink-soft">
                      Aucune réservation pour le moment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ------------------------------ SCANNER QR --------------------- */}
      {tab === "scan" && (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <div className="rounded-[26px] border border-ink/12 bg-ink p-6 text-sand">
            <h2 className="font-display text-lg font-extrabold text-paper">Validation à l'embarquement</h2>
            <p className="mt-1.5 text-sm text-sand/65">
              Scannez le QR du passager (ou saisissez son code). La photo enregistrée à la réservation s'affiche : zéro
              fraude, un billet ne peut être validé qu'une seule fois.
            </p>
            <div className="relative mt-6 aspect-square w-full max-w-[280px] overflow-hidden rounded-[26px] border border-sand/20 bg-sand/5">
              <div className="absolute inset-6 rounded-2xl border-2 border-dashed border-sand/25" />
              <div
                className="absolute inset-x-6 top-1/2 h-0.5 bg-orange"
                style={{ animation: scanning ? "var(--animate-scan)" : "none" }}
              />
              <QrIcon className="absolute inset-0 m-auto h-16 w-16 text-sand/25" />
              <p className="absolute inset-x-0 bottom-3 text-center text-[10px] font-bold uppercase tracking-[0.16em] text-sand/45">
                {scanning ? "Lecture du QR…" : "Caméra prête"}
              </p>
            </div>
            <form
              className="mt-5 flex gap-2"
              onSubmit={async (event) => {
                event.preventDefault();
                if (!code.trim()) return;
                setScanning(true);
                const result = await post({ action: "validate", code: code.trim() });
                setScanning(false);
                if (result) {
                  setScanResult({ ok: true, ...result });
                  setFeedback({ tone: "ok", text: `Billet validé : ${result.passengerName}, siège ${result.seatLabel}.` });
                  setCode("");
                } else {
                  setScanResult({ ok: false, message: feedback?.text ?? "Billet refusé." });
                }
              }}
            >
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="AVT-8F2KQ9PL-A2"
                className="h-12 flex-1 rounded-xl border border-sand/20 bg-sand/10 px-4 font-mono text-sm text-sand placeholder:text-sand/35 outline-none focus:border-orange"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-orange px-5 font-display text-sm font-extrabold text-paper transition hover:bg-ember disabled:opacity-60"
              >
                Valider
              </button>
            </form>
            <p className="mt-3 text-[11px] text-sand/45">
              Exemple de billet démo : <span className="font-mono text-gold">AVT-DEMO0001-A</span>
            </p>
          </div>

          <div className="space-y-4">
            {scanResult && (
              <div
                className={cn(
                  "rounded-[26px] border p-6",
                  scanResult.ok ? "border-forest/35 bg-forest/8" : "border-danger/35 bg-danger/8",
                )}
              >
                {scanResult.ok ? (
                  <>
                    <p className="flex items-center gap-2 font-display text-lg font-extrabold text-forest">
                      <CheckIcon className="h-5 w-5" /> Passager autorisé à embarquer
                    </p>
                    <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                      <InfoLine label="Passager" value={scanResult.passengerName ?? ""} />
                      <InfoLine label="Siège" value={scanResult.seatLabel ?? ""} />
                      <InfoLine label="Selfie de contrôle" value={scanResult.selfieRef ?? "à prendre"} />
                      <InfoLine label="Embarquement" value={scanResult.priorityBoarding ? "Prioritaire (zone avant)" : "Standard"} />
                    </dl>
                    <p className="mt-4 text-xs text-ink-soft">
                      Points AfriRewards crédités automatiquement. Le statut du billet passe à « validé » : il ne peut plus
                      être présenté une seconde fois.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="flex items-center gap-2 font-display text-lg font-extrabold text-danger">
                      <AlertIcon className="h-5 w-5" /> Billet refusé
                    </p>
                    <p className="mt-2 text-sm text-ink-soft">{scanResult.message}</p>
                  </>
                )}
              </div>
            )}
            <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
              <h3 className="font-display text-sm font-extrabold">Derniers avis voyageurs</h3>
              <ul className="mt-3 space-y-3">
                {data.reviews.map((review) => (
                  <li key={review.id} className="border-b border-ink/8 pb-3 last:border-0">
                    <p className="flex items-center gap-2 text-xs font-bold">
                      <StarIcon className="h-3.5 w-3.5 fill-gold text-gold" /> {review.rating}/5 · {review.authorName}
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">“{review.comment}”</p>
                  </li>
                ))}
                {data.reviews.length === 0 && <li className="text-sm text-ink-soft">Aucun avis pour l'instant.</li>}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ SÉCURITÉ ----------------------- */}
      {tab === "safety" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Kpi icon={<ShieldIcon className="h-5 w-5" />} value={`${data.agency.safety}/100`} label="Score sécurité agence" hint="Moyenne pondérée des trajets" tone />
            <Kpi icon={<AlertIcon className="h-5 w-5" />} value={String(data.alerts.filter((a) => !a.resolved).length)} label="Alertes ouvertes" hint="Vitesse, freinage, fatigue" />
            <Kpi icon={<TrophyIcon className="h-5 w-5" />} value={data.agency.certified ? "Certifiée" : "Suspendue"} label="Badge du mois" hint={`${data.agency.speedAlerts} alertes vitesse cumulées`} />
          </div>

          <div className="overflow-hidden rounded-[26px] border border-ink/12 bg-paper">
            <div className="border-b border-ink/10 px-6 py-4">
              <h2 className="font-display text-lg font-extrabold">Alertes de conduite en temps réel</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Déclenchées par le limiteur de vitesse par zone dangereuse, la caméra de détection de somnolence et la
                télémétrie embarquée. Au-delà de 8 alertes vitesse non traitées dans le mois, le badge « Agence certifiée »
                est retiré automatiquement.
              </p>
            </div>
            <ul className="divide-y divide-ink/8">
              {data.alerts.map((alert) => (
                <li key={alert.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                      alert.severity === "critique" ? "bg-danger/15 text-danger" : alert.severity === "élevée" ? "bg-gold/20 text-[#8a5c11]" : "bg-clay text-ink-soft",
                    )}
                  >
                    <GaugeIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-extrabold">
                      {alert.type === "overspeed" ? "Dépassement de vitesse" : alert.type === "hardBrake" ? "Freinage brusque" : alert.type === "fatigue" ? "Somnolence détectée" : "Immobilisation prolongée"}
                      {alert.speedKmh ? ` · ${alert.speedKmh} km/h` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {alert.location} · {alert.vehiclePlate} · {new Date(alert.at).toLocaleString("fr-FR")} · gravité {alert.severity}
                    </p>
                  </div>
                  {alert.resolved ? (
                    <span className="rounded-full bg-forest/12 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-forest">Traitée</span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const result = await post({ action: "resolve-alert", alertId: alert.id });
                        if (result) setFeedback({ tone: "ok", text: "Alerte marquée comme traitée : le chauffeur recevra un rappel de consigne." });
                      }}
                      className="rounded-full border border-ink/15 px-4 py-2 text-xs font-extrabold transition hover:border-forest hover:text-forest disabled:opacity-60"
                    >
                      Marquer traitée
                    </button>
                  )}
                </li>
              ))}
              {data.alerts.length === 0 && <li className="px-6 py-8 text-center text-sm text-ink-soft">Aucune alerte : conduite propre 🎉</li>}
            </ul>
          </div>
        </div>
      )}

      {/* ------------------------------ LISTE NOIRE -------------------- */}
      {tab === "trust" && (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
            <h2 className="font-display text-lg font-extrabold">Liste noire partagée entre agences</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Un passager signalé ici est bloqué à la réservation chez toutes les agences partenaires. La réservation
              échoue immédiatement avec le motif affiché.
            </p>
            <ul className="mt-4 space-y-2.5">
              {data.blacklist.map((entry) => (
                <li key={entry.id} className="rounded-2xl border border-danger/25 bg-danger/6 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-sm font-extrabold">{entry.passengerName}</p>
                    <span className="font-mono text-xs text-ink-soft">{entry.passengerPhone}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-soft">{entry.reason}</p>
                  <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-wide text-danger">
                    {entry.shared ? "Partagé avec le réseau" : "Interne à l'agence"}
                  </p>
                </li>
              ))}
              {data.blacklist.length === 0 && <li className="text-sm text-ink-soft">Liste vide.</li>}
            </ul>
          </div>

          <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
            <h2 className="font-display text-lg font-extrabold">Signaler un passager</h2>
            <form
              className="mt-4 grid gap-4"
              onSubmit={async (event) => {
                event.preventDefault();
                const result = await post({ action: "blacklist", ...blackForm });
                if (result) {
                  setFeedback({ tone: "ok", text: "Passager ajouté à la liste noire partagée." });
                  setBlackForm({ passengerName: "", passengerPhone: "", reason: "" });
                }
              }}
            >
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Nom complet</span>
                <input value={blackForm.passengerName} onChange={(event) => setBlackForm({ ...blackForm, passengerName: event.target.value })}
                  className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Téléphone</span>
                <input value={blackForm.passengerPhone} onChange={(event) => setBlackForm({ ...blackForm, passengerPhone: event.target.value })}
                  className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Motif</span>
                <textarea rows={3} value={blackForm.reason} onChange={(event) => setBlackForm({ ...blackForm, reason: event.target.value })}
                  placeholder="Billet falsifié, refus d'embarquement, comportement dangereux…"
                  className="w-full rounded-xl border border-ink/12 bg-sand/50 p-3 text-sm font-semibold outline-none focus:border-orange" />
              </label>
              <button type="submit" disabled={busy}
                className="inline-flex items-center gap-2 rounded-full bg-danger px-5 py-3 font-display text-sm font-extrabold text-paper transition hover:brightness-110 disabled:opacity-60">
                <LockIcon className="h-4 w-4" /> Ajouter à la liste partagée
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------ ABONNEMENT & BOOST ------------- */}
      {tab === "billing" && (
        <div className="space-y-6">
          <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-extrabold">Abonnement agence & visibilité</h2>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-soft">
                  Le prélèvement passe par Mobile Money ou carte via CinetPay, il est reconduit tous les 30 jours et
                  résiliable à tout moment. Le niveau de boost modifie immédiatement votre position dans les résultats de
                  recherche, sans jamais masquer votre score sécurité.
                </p>
              </div>
              <div className="rounded-2xl border border-forest/25 bg-forest/8 px-4 py-3 text-right">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Plan actuel</p>
                <p className="mt-1 font-display text-lg font-extrabold capitalize text-forest">
                  {data.agency.subscriptionPlan ?? "essentiel"}
                </p>
                <p className="text-[11px] font-semibold text-ink-soft">
                  statut : {data.agency.subscriptionStatus ?? "aucun"}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                Moyen de prélèvement
              </span>
              {[
                { key: "mtn", label: "MTN MoMo" },
                { key: "orange", label: "Orange Money" },
                { key: "card", label: "Carte bancaire" },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setBillingMethod(item.key)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-xs font-extrabold transition",
                    billingMethod === item.key
                      ? "border-orange bg-orange text-paper"
                      : "border-ink/12 bg-sand/60 text-ink-soft hover:border-orange/50",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {plans.map((plan) => {
              const current = data.agency.subscriptionPlan === plan.key;
              return (
                <div
                  key={plan.key}
                  className={cn(
                    "flex h-full flex-col rounded-[26px] border p-6",
                    plan.highlight ? "border-orange bg-orange/6" : "border-ink/12 bg-paper",
                  )}
                >
                  {plan.highlight && (
                    <span className="mb-3 w-fit rounded-full bg-orange px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-paper">
                      Le plus choisi
                    </span>
                  )}
                  <p className="font-display text-xl font-extrabold">{plan.name}</p>
                  <p className="mt-2 font-display text-3xl font-extrabold leading-none">
                    {plan.priceFcfa === 0 ? "Gratuit" : fcfa(plan.priceFcfa)}
                    <span className="ml-1 text-xs font-bold text-ink-soft">{plan.period}</span>
                  </p>
                  <ul className="mt-4 flex-1 space-y-2">
                    {plan.perks.map((perk) => (
                      <li key={perk} className="flex gap-2 text-sm leading-snug text-ink-soft">
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                        {perk}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 grid gap-2">
                    <button
                      type="button"
                      disabled={busy || billingBusy === plan.key}
                      onClick={async () => {
                        setBillingBusy(plan.key);
                        const result = await post({ action: "subscribe", plan: plan.key, method: billingMethod });
                        setBillingBusy(null);
                        if (result) setFeedback({ tone: "ok", text: result.message ?? `Abonnement ${plan.name} activé.` });
                      }}
                      className={cn(
                        "rounded-full px-4 py-2.5 font-display text-xs font-extrabold transition disabled:opacity-60",
                        current ? "border border-forest/40 text-forest" : "bg-ink text-paper hover:bg-forest",
                      )}
                    >
                      {billingBusy === plan.key ? "Prélèvement…" : current ? "Repayer ce plan" : `Passer au plan ${plan.name}`}
                    </button>
                    <button
                      type="button"
                      disabled={busy || billingBusy === `${plan.key}-fail`}
                      onClick={async () => {
                        setBillingBusy(`${plan.key}-fail`);
                        await post({ action: "subscribe", plan: plan.key, method: billingMethod, simulateFailure: true });
                        setBillingBusy(null);
                      }}
                      className="rounded-full border border-ink/12 px-4 py-2 text-[11px] font-bold text-ink-soft transition hover:border-danger hover:text-danger disabled:opacity-60"
                    >
                      Simuler un échec de prélèvement
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-[26px] border border-ink/12 bg-paper">
            <div className="border-b border-ink/10 px-6 py-4">
              <h3 className="font-display text-lg font-extrabold">Historique des prélèvements</h3>
              <p className="mt-1 text-xs text-ink-soft">
                Chaque ligne correspond à une transaction CinetPay horodatée, exportable pour votre comptabilité.
              </p>
            </div>
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-clay/40 text-[10px] uppercase tracking-[0.14em] text-ink-soft">
                  <tr>
                    <th className="px-6 py-3 font-extrabold">Plan</th>
                    <th className="px-4 py-3 font-extrabold">Montant</th>
                    <th className="px-4 py-3 font-extrabold">Moyen</th>
                    <th className="px-4 py-3 font-extrabold">Référence</th>
                    <th className="px-4 py-3 font-extrabold">Début</th>
                    <th className="px-6 py-3 font-extrabold">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.subscriptions ?? []).map((subscription) => (
                    <tr key={subscription.id} className="border-t border-ink/6">
                      <td className="px-6 py-3.5 font-display font-extrabold capitalize">{subscription.plan}</td>
                      <td className="px-4 py-3.5">{subscription.amount === 0 ? "Gratuit" : fcfa(subscription.amount)}</td>
                      <td className="px-4 py-3.5 uppercase">{subscription.method}</td>
                      <td className="px-4 py-3.5 font-mono text-xs">{subscription.transactionRef}</td>
                      <td className="px-4 py-3.5 text-xs">{new Date(subscription.startedAt).toLocaleDateString("fr-FR")}</td>
                      <td className="px-6 py-3.5">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide",
                            subscription.status === "active"
                              ? "bg-forest/12 text-forest"
                              : subscription.status === "echoue"
                                ? "bg-danger/12 text-danger"
                                : "bg-gold/20 text-[#8a5c11]",
                          )}
                        >
                          {subscription.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(data.subscriptions ?? []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-sm text-ink-soft">
                        Aucun prélèvement enregistré.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ ÉVÉNEMENTS --------------------- */}
      {tab === "events" && (
        <div className="grid gap-6 lg:grid-cols-[.95fr_1.05fr] lg:items-start">
          <form
            className="rounded-[26px] border border-ink/12 bg-paper p-6"
            onSubmit={async (event) => {
              event.preventDefault();
              if (eventForm.title.trim().length < 4) {
                setFeedback({ tone: "error", text: "Donnez un titre d'événement (4 caractères minimum)." });
                return;
              }
              const startsAt = new Date(`${eventForm.date}T${eventForm.time}:00`);
              const result = await post({
                action: "publish-event",
                title: eventForm.title.trim(),
                kind: "agence",
                city: eventForm.city,
                venue: eventForm.venue.trim() || `Gare ${data.agency.name}`,
                startsAt: startsAt.toISOString(),
                priceFcfa: Number(eventForm.priceFcfa),
                seatsTotal: Number(eventForm.seatsTotal),
                description:
                  eventForm.description.trim() ||
                  "Événement organisé par l'agence : billetterie payée dans AfriVoyage, places limitées.",
              });
              if (result) {
                setFeedback({ tone: "ok", text: result.message ?? "Événement publié." });
                setEventForm({ ...eventForm, title: "", description: "" });
              }
            }}
          >
            <h2 className="font-display text-lg font-extrabold">Publier un événement</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              Départ spécial, excursion avec navette, formation chauffeurs : la billetterie est encaissée dans l'app
              (commission 8 %) et les places se remplissent en temps réel.
            </p>
            <div className="mt-5 grid gap-4">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Titre</span>
                <input
                  value={eventForm.title}
                  onChange={(event) => setEventForm({ ...eventForm, title: event.target.value })}
                  placeholder="Nuit du Makossa à bord"
                  className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Ville"
                  value={eventForm.city}
                  onChange={(value) => setEventForm({ ...eventForm, city: value })}
                  options={cities.map((city) => ({ value: city.name, label: city.name }))}
                />
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Lieu</span>
                  <input
                    value={eventForm.venue}
                    onChange={(event) => setEventForm({ ...eventForm, venue: event.target.value })}
                    placeholder="Gare Bonanjo"
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Date</span>
                  <input
                    type="date"
                    value={eventForm.date}
                    onChange={(event) => setEventForm({ ...eventForm, date: event.target.value })}
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Heure</span>
                  <input
                    type="time"
                    value={eventForm.time}
                    onChange={(event) => setEventForm({ ...eventForm, time: event.target.value })}
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
                  />
                </label>
                <Select
                  label="Prix du billet"
                  value={eventForm.priceFcfa}
                  onChange={(value) => setEventForm({ ...eventForm, priceFcfa: value })}
                  options={[0, 2000, 5000, 10000, 18000, 35000].map((price) => ({
                    value: String(price),
                    label: price === 0 ? "Gratuit" : fcfa(price),
                  }))}
                />
                <Select
                  label="Places"
                  value={eventForm.seatsTotal}
                  onChange={(value) => setEventForm({ ...eventForm, seatsTotal: value })}
                  options={[30, 50, 60, 100, 150, 300].map((seat) => ({ value: String(seat), label: `${seat} places` }))}
                />
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Description</span>
                <textarea
                  rows={3}
                  value={eventForm.description}
                  onChange={(event) => setEventForm({ ...eventForm, description: event.target.value })}
                  placeholder="Programme, ce qui est inclus, point de rendez-vous…"
                  className="w-full rounded-xl border border-ink/12 bg-sand/50 p-3 text-sm font-semibold outline-none focus:border-orange"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-orange px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember disabled:opacity-60"
              >
                <BellIcon className="h-4 w-4" /> Publier l'événement
              </button>
            </div>
          </form>

          <div className="space-y-4">
            {(data.events ?? []).map((item) => {
              const fill = Math.round((item.seatsSold / Math.max(1, item.seatsTotal)) * 100);
              return (
                <div key={item.id} className="rounded-[24px] border border-ink/12 bg-paper p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-extrabold">{item.title}</h3>
                      <p className="mt-1 text-xs font-semibold text-ink-soft">
                        {fmtDayShort(item.startsAt)} {fmtTime(item.startsAt)} · {item.venue}, {item.city}
                      </p>
                    </div>
                    <p className="font-display text-lg font-extrabold text-forest">
                      {item.priceFcfa === 0 ? "Gratuit" : fcfa(item.priceFcfa)}
                    </p>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
                    <div className="h-full rounded-full bg-orange transition-all duration-1000" style={{ width: `${Math.max(4, fill)}%` }} />
                  </div>
                  <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                    {item.seatsSold}/{item.seatsTotal} places vendues ({fill}%)
                  </p>
                </div>
              );
            })}
            {(data.events ?? []).length === 0 && (
              <div className="rounded-[24px] border border-dashed border-ink/20 bg-paper p-8 text-center text-sm text-ink-soft">
                Aucun événement publié pour l'instant.
              </div>
            )}
            <Link
              href="/evenements"
              className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-5 py-2.5 font-display text-xs font-extrabold transition hover:border-orange hover:text-ember"
            >
              Voir la page publique des événements <ChevronIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
      {/* ------------------------------ GUICHETS & ZONES --------------- */}
      {tab === "branches" && (
        <div className="grid gap-6 lg:grid-cols-[.9fr_1.1fr] lg:items-start">
          <form
            className="rounded-[26px] border border-ink/12 bg-paper p-6"
            onSubmit={async (event) => {
              event.preventDefault();
              if (branchForm.zone.trim().length < 2) {
                setFeedback({ tone: "error", text: "Indiquez la zone ou le quartier du guichet (ex. Bonanjo, Mvan, Nkwen)." });
                return;
              }
              const result = await post({
                action: "add-branch",
                city: branchForm.city,
                zone: branchForm.zone.trim(),
                kind: branchForm.kind,
                address: branchForm.address.trim() || `${branchForm.zone.trim()}, ${branchForm.city}`,
                phone: branchForm.phone.trim(),
                hours: branchForm.hours,
                counters: Number(branchForm.counters),
              });
              if (result) {
                setFeedback({ tone: "ok", text: result.message ?? "Guichet ajouté." });
                setBranchForm({ ...branchForm, zone: "", address: "", phone: "" });
              }
            }}
          >
            <h2 className="font-display text-lg font-extrabold">Ouvrir un guichet</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              Une agence est identifiable par <strong>ville + zone</strong>. Chaque guichet publié devient un point
              d'embarquement : il apparaît sur la fiche du trajet, sur le billet QR et sur la fiche forces de l'ordre.
            </p>
            <div className="mt-5 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Ville"
                  value={branchForm.city}
                  onChange={(value) => setBranchForm({ ...branchForm, city: value })}
                  options={cities.map((city) => ({ value: city.name, label: city.name }))}
                />
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                    Zone / quartier
                  </span>
                  <datalist id="av-hoods">{hoods.map((h) => <option key={h} value={h} />)}</datalist>
                  <input
                    value={branchForm.zone}
                    onChange={(event) => setBranchForm({ ...branchForm, zone: event.target.value })}
                    list="av-hoods"
                    placeholder="Choisir ou saisir un quartier"
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
                  />
                </label>
                <Select
                  label="Type de point"
                  value={branchForm.kind}
                  onChange={(value) => setBranchForm({ ...branchForm, kind: value })}
                  options={[
                    { value: "gare", label: "Gare routière" },
                    { value: "guichet", label: "Guichet de quartier" },
                    { value: "point-relais", label: "Point relais partenaire" },
                  ]}
                />
                <Select
                  label="Nombre de guichets"
                  value={branchForm.counters}
                  onChange={(value) => setBranchForm({ ...branchForm, counters: value })}
                  options={[1, 2, 3, 4, 6, 8].map((n) => ({ value: String(n), label: `${n} guichet(s)` }))}
                />
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Adresse</span>
                  <input
                    value={branchForm.address}
                    onChange={(event) => setBranchForm({ ...branchForm, address: event.target.value })}
                    placeholder="Face pharmacie du carrefour, rue des Écoles"
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Téléphone du guichet</span>
                  <input
                    value={branchForm.phone}
                    onChange={(event) => setBranchForm({ ...branchForm, phone: event.target.value })}
                    placeholder="+237 6 …"
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Horaires</span>
                  <input
                    value={branchForm.hours}
                    onChange={(event) => setBranchForm({ ...branchForm, hours: event.target.value })}
                    className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-orange px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember disabled:opacity-60"
              >
                <PinIcon className="h-4 w-4" /> Publier ce guichet
              </button>
            </div>
          </form>

          <div className="space-y-4">
            {(() => {
              const list = data.branches ?? [];
              const byCity = new Map<string, typeof list>();
              list.forEach((branch) => {
                const rows = byCity.get(branch.city) ?? [];
                rows.push(branch);
                byCity.set(branch.city, rows);
              });
              return (
                <>
                  <div className="rounded-[24px] border border-ink/12 bg-ink p-5 text-sand">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold">Couverture réseau</p>
                    <p className="mt-2 font-display text-2xl font-extrabold text-paper">
                      {byCity.size} ville{byCity.size > 1 ? "s" : ""} · {list.length} guichets
                    </p>
                    <p className="mt-1.5 text-sm text-sand/65">
                      Chaque point est identifié par son nom, sa ville, sa zone, son adresse, son téléphone et ses horaires
                      — les voyageurs choisissent leur guichet de départ en connaissance de cause.
                    </p>
                  </div>
                  {[...byCity.entries()].map(([city, rows]) => (
                    <div key={city} className="rounded-[24px] border border-ink/12 bg-paper p-5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-base font-extrabold">{city}</h3>
                        <span className="rounded-full bg-clay px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-ink-soft">
                          {rows.length} zone{rows.length > 1 ? "s" : ""}
                        </span>
                      </div>
                      <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        {rows.map((branch) => (
                          <li key={branch.id} className="rounded-2xl border border-ink/10 bg-sand/40 p-3.5">
                            <p className="font-display text-sm font-extrabold">
                              {branch.zone}
                              {branch.isMain && <span className="ml-2 text-[10px] font-bold uppercase tracking-wide text-forest">siège</span>}
                            </p>
                            <p className="mt-1 text-[11px] text-ink-soft">{branch.name}</p>
                            <p className="mt-1 text-[11px] text-ink-soft">{branch.address}</p>
                            <p className="mt-1.5 text-[11px] font-semibold text-ink-soft">
                              {branch.kind} · {branch.counters} guichet(s) · {branch.hours}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {branch.phone && (
                                <a href={`tel:${branch.phone}`} className="text-[11px] font-extrabold text-forest hover:text-orange">
                                  {branch.phone}
                                </a>
                              )}
                              {branch.lat && branch.lng && (
                                <a
                                  href={`https://www.google.com/maps/search/?api=1&query=${branch.lat},${branch.lng}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] font-extrabold text-forest hover:text-orange"
                                >
                                  GPS ↗
                                </a>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({ icon, value, label, hint, tone = false }: { icon: React.ReactNode; value: string; label: string; hint: string; tone?: boolean }) {
  return (
    <div className="rounded-[24px] border border-ink/12 bg-paper p-5">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange/12 text-ember">{icon}</span>
      <p className={cn("mt-3 font-display text-2xl font-extrabold leading-none", tone && "text-forest")}>{value}</p>
      <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{label}</p>
      <p className="mt-1.5 text-xs leading-snug text-ink-soft/80">{hint}</p>
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: number }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-sand/50 px-3 py-2">
      <p className="font-display text-lg font-extrabold leading-none" style={{ color: scoreColor(tone) }}>
        {value}
      </p>
      <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink-soft">{label}</p>
    </div>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-ink/10 bg-paper px-3 py-2">
      <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{label}</dt>
      <dd className="mt-0.5 font-display text-sm font-extrabold">{value}</dd>
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none transition focus:border-orange"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
