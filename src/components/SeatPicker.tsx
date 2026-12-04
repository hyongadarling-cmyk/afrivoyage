"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertIcon,
  BellIcon,
  CameraIcon,
  CheckIcon,
  ChevronIcon,
  LockIcon,
  MealIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/Icons";
import { BusPlan3D, BusSideView } from "@/components/Scene3D";
import type { TripResult } from "@/lib/data";
import { cn, fcfa, fmtTime, ZONE_HINTS, ZONE_LABELS } from "@/lib/utils";

export type SeatRow = {
  id: number;
  label: string;
  row: number;
  col: number;
  zone: string;
  premium: boolean;
  side: string;
  status: string;
};

export type PickerUser = {
  id: number;
  name: string;
  phone: string | null;
  frequentMember: boolean;
  trustedContactName: string | null;
  trustedContactPhone: string | null;
  selfieRef: string | null;
} | null;

const MEALS = [
  { label: "Poulet DG + bissap", price: 3500 },
  { label: "Ndolé + plantain mûr", price: 3000 },
  { label: "Brochettes + pain", price: 1500 },
  { label: "Eru + water fufu", price: 3500 },
];

export type BoardingBranch = { id: number; name: string; zone: string; kind: string; address: string | null; hours: string; phone: string | null };

export function SeatPicker({
  trip,
  seats,
  user,
  initialPassengers = 1,
  branches = [],
}: {
  trip: TripResult;
  seats: SeatRow[];
  user: PickerUser;
  initialPassengers?: number;
  branches?: BoardingBranch[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [passengers, setPassengers] = useState(Math.max(1, Math.min(6, initialPassengers)));
  const [name, setName] = useState(user?.name ?? "");
  const [branchId, setBranchId] = useState<number | null>(branches.length === 1 ? branches[0].id : null);
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [insurance, setInsurance] = useState(true);
  const [group, setGroup] = useState(initialPassengers >= 3);
  const [roundTrip, setRoundTrip] = useState(false);
  const [share, setShare] = useState(true);
  const [trustedContact, setTrustedContact] = useState(
    user?.trustedContactName ? `${user.trustedContactName} · ${user.trustedContactPhone ?? ""}` : "",
  );
  const [selfie, setSelfie] = useState(Boolean(user?.selfieRef));
  const [mealStop, setMealStop] = useState("");
  const [mealChoice, setMealChoice] = useState("");
  const [zoneFilter, setZoneFilter] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [waitlistZone, setWaitlistZone] = useState<string | null>(null);
  const [waitlistDone, setWaitlistDone] = useState<string | null>(null);

  const columns = trip.vehicle.columns;
  const rows = Math.max(...seats.map((s) => s.row), 1);

  const byRow = useMemo(() => {
    const map = new Map<number, SeatRow[]>();
    seats.forEach((seat) => {
      const list = map.get(seat.row) ?? [];
      list.push(seat);
      map.set(seat.row, list);
    });
    return map;
  }, [seats]);

  const unitPrice = group && selected.length >= 3 ? Math.round((trip.priceFcfa * (100 - trip.groupDiscountPct)) / 100 / 500) * 500 : trip.priceFcfa;
  const frequentDiscount = user?.frequentMember ? Math.round(unitPrice * 0.1 * selected.length) : 0;
  const meal = MEALS.find((m) => m.label === mealChoice);
  const insuranceTotal = insurance ? trip.insuranceFcfa * selected.length : 0;
  const subtotal = unitPrice * selected.length - frequentDiscount + insuranceTotal + (meal ? meal.price : 0);
  const roundTripTotal = roundTrip ? subtotal * 2 : subtotal;

  function toggle(label: string) {
    const seat = seats.find((s) => s.label === label);
    if (!seat || seat.status !== "free") return;
    setSelected((current) => {
      if (current.includes(label)) return current.filter((l) => l !== label);
      if (current.length >= passengers) {
        setError(`Vous avez déjà ${passengers} siège${passengers > 1 ? "s" : ""}. Augmentez le nombre de passagers pour en choisir davantage.`);
        return current;
      }
      setError(null);
      return [...current, label];
    });
  }

  async function joinWaitlist(zone: string) {
    if (!user) {
      router.push("/connexion");
      return;
    }
    setWaitlistZone(zone);
    const response = await fetch("/api/safety", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "waitlist", tripId: trip.id, zone }),
    });
    setWaitlistZone(null);
    const data = await response.json();
    if (response.ok) {
      setWaitlistDone(`Zone ${zone} · position ${data.position} sur la liste d'attente. Vous recevrez un SMS dès qu'une place se libère.`);
    } else {
      setError(data.error ?? "Inscription à la liste d'attente impossible.");
    }
  }

  async function submit() {
    if (!user) {
      router.push(`/connexion?next=${encodeURIComponent(`/trajet/${trip.id}`)}`);
      return;
    }
    if (!selected.length) {
      setError("Choisissez au moins un siège sur le plan du bus.");
      return;
    }
    if (branches.length && !branchId) {
      setError("Choisissez le guichet (quartier) où vous prenez le bus.");
      return;
    }
    if (name.trim().length < 3) {
      setError("Indiquez le nom complet du passager (il figurera sur le billet et sera vérifié au scan).");
      return;
    }
    setBusy(true);
    setError(null);
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tripId: trip.id,
        seatLabels: selected,
        branchId: branchId ?? undefined,
        passengerName: name.trim(),
        passengerPhone: phone.trim(),
        withInsurance: insurance,
        groupBooking: group && selected.length >= 3,
        roundTrip,
        shareItinerary: share,
        trustedContact,
        selfieRef: selfie ? user.selfieRef ?? "SLF-AUTO" : undefined,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setBusy(false);
      setError(data.error ?? "Réservation impossible.");
      return;
    }
    if (meal && mealStop) {
      await fetch(`/api/bookings/${data.booking.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "meal",
          stopName: mealStop,
          restaurant: trip.stops.find((s) => s.name === mealStop)?.restaurant ?? mealStop,
          meal: meal.label,
          priceFcfa: meal.price,
        }),
      });
    }
    setBusy(false);
    router.push(`/paiement/${data.booking.id}`);
  }

  const nutritionStops = trip.stops.filter((stop) => stop.kind === "nutrition");

  if (!user) {
    return (
      <div className="rounded-[28px] border border-ink/12 bg-paper p-8 text-center">
        <LockIcon className="mx-auto h-9 w-9 text-orange" />
        <h3 className="mt-4 font-display text-xl font-extrabold">Connectez-vous pour choisir vos sièges</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
          Votre compte garde vos passagers enregistrés, votre selfie de contrôle, votre contact de confiance et vos points
          AfriRewards. La réservation et le paiement prennent ensuite moins de deux minutes.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={`/connexion?next=${encodeURIComponent(`/trajet/${trip.id}`)}`}
            className="rounded-full bg-orange px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
          >
            Se connecter / Créer un compte
          </Link>
          <Link
            href="/recherche"
            className="rounded-full border border-ink/15 px-6 py-3 font-display text-sm font-extrabold transition hover:border-forest hover:text-forest"
          >
            Retour aux trajets
          </Link>
        </div>
        <p className="mt-4 text-xs font-semibold text-ink-soft">Compte démo : parvel@afrivoyage.cm · demo1234</p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr] lg:items-start">
      {/* ------------------------------ seat map ------------------------- */}
      <div className="rounded-[28px] border border-ink/12 bg-paper p-5 shadow-[0_30px_60px_-46px_rgba(20,32,26,.7)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/8 pb-4">
          <div>
            <h3 className="font-display text-lg font-extrabold">Choisissez vos sièges</h3>
            <p className="mt-1 text-xs text-ink-soft">
              {trip.vehicle.label} · {trip.vehicle.plate} · {seats.length} places · départ {fmtTime(trip.departAt)}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold text-ink-soft">
            <span className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-md border border-forest/50 bg-forest/20" /> libre
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-md bg-danger/70" /> pris
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-md bg-orange" /> votre choix
            </span>
            <span className="hidden items-center gap-1.5 sm:flex">
              <span className="h-3.5 w-3.5 rounded-md border border-gold/60 bg-gold/30" /> premium
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setZoneFilter(null)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
              zoneFilter === null ? "border-ink bg-ink text-paper" : "border-ink/12 bg-sand/60 text-ink-soft hover:border-ink/40",
            )}
          >
            Tout le bus
          </button>
          {["avant", "milieu", "arriere"].map((zone) => {
            const data = trip.zones[zone];
            return (
              <button
                key={zone}
                type="button"
                onClick={() => setZoneFilter(zone)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                  zoneFilter === zone ? "border-forest bg-forest text-paper" : "border-ink/12 bg-sand/60 text-ink-soft hover:border-forest/50",
                  data?.closed && zoneFilter !== zone && "border-danger/40 text-danger",
                )}
              >
                {ZONE_LABELS[zone]} · {data ? `${data.free}/${data.total}` : "—"}
              </button>
            );
          })}
        </div>

        <div className="mt-6 overflow-hidden rounded-[26px] border border-ink/12 bg-gradient-to-b from-paper to-sand/70 p-4 sm:p-5">
          <BusSideView
            color={trip.agency.color}
            plate={trip.vehicle.plate}
            sign={`${trip.origin.toUpperCase()} → ${trip.destination.toUpperCase()}`}
          />
          <p className="mt-2 text-center text-[11px] font-semibold text-ink-soft">
            {trip.vehicle.label} · {trip.vehicle.capacity} places · chauffeur {trip.vehicle.driverName} · plaque visible
            avant le départ
          </p>
        </div>

        <div className="mt-6">
          <BusPlan3D
            seats={seats}
            columns={columns}
            selected={selected}
            onToggle={toggle}
            color={trip.agency.color}
            plate={trip.vehicle.plate}
            zoneFilter={zoneFilter}
          />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {["avant", "milieu", "arriere"].map((zone) => {
            const data = trip.zones[zone];
            if (!data) return null;
            return (
              <div
                key={zone}
                className={cn(
                  "rounded-2xl border p-4 transition",
                  data.closed ? "border-danger/35 bg-danger/6" : "border-ink/10 bg-sand/50",
                )}
              >
                <p className="font-display text-sm font-extrabold">{ZONE_LABELS[zone]}</p>
                <p className="mt-1 text-xs leading-snug text-ink-soft">{ZONE_HINTS[zone]}</p>
                <p className={cn("mt-2 font-display text-lg font-extrabold", data.closed ? "text-danger" : "text-forest")}>
                  {data.closed ? "Zone complète" : `${data.free} place${data.free > 1 ? "s" : ""} libre${data.free > 1 ? "s" : ""}`}
                </p>
                {data.closed && (
                  <div className="mt-3 space-y-2">
                    <p className="text-[11px] font-semibold text-ink-soft">
                      Compensation proposée : −1 000 FCFA en zone {zone === "avant" ? "milieu" : "avant"} ou embarquement
                      prioritaire.
                    </p>
                    <button
                      type="button"
                      onClick={() => joinWaitlist(zone)}
                      disabled={waitlistZone === zone}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-forest bg-paper px-3 py-2 text-xs font-extrabold text-forest transition hover:bg-forest hover:text-paper disabled:opacity-60"
                    >
                      <BellIcon className="h-3.5 w-3.5" />
                      {waitlistZone === zone ? "Inscription…" : "Liste d'attente SMS"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {waitlistDone && (
          <p className="mt-4 flex items-start gap-2 rounded-2xl border border-forest/30 bg-forest/8 p-3 text-sm text-forest">
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {waitlistDone}
          </p>
        )}
      </div>

      {/* ------------------------------ options -------------------------- */}
      <div className="space-y-5 lg:sticky lg:top-28">
        <div className="rounded-[28px] border border-ink/12 bg-paper p-5 sm:p-6">
          <h3 className="font-display text-lg font-extrabold">Passagers & options</h3>

          <div className="mt-4 flex items-center justify-between rounded-2xl border border-ink/10 bg-sand/60 px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-bold">
              <UsersIcon className="h-4 w-4 text-forest" /> Nombre de sièges
            </span>
            <span className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPassengers((p) => Math.max(1, p - 1))}
                className="grid h-8 w-8 place-items-center rounded-lg border border-ink/12 bg-paper font-bold transition hover:border-orange hover:text-orange"
              >
                −
              </button>
              <span className="w-6 text-center font-display text-lg font-extrabold">{passengers}</span>
              <button
                type="button"
                onClick={() => setPassengers((p) => Math.min(8, p + 1))}
                className="grid h-8 w-8 place-items-center rounded-lg border border-ink/12 bg-paper font-bold transition hover:border-orange hover:text-orange"
              >
                +
              </button>
            </span>
          </div>

          {branches.length > 0 && (
            <fieldset className="mt-4">
              <legend className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                Où prenez-vous le bus ? ({trip.agency.name}, {trip.origin})
              </legend>
              <div className="grid gap-2">
                {branches.map((b) => (
                  <label key={b.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 ${branchId === b.id ? "border-forest bg-forest/5 ring-1 ring-forest" : "border-ink/12 bg-white"}`}>
                    <input type="radio" name="boarding-branch" checked={branchId === b.id} onChange={() => setBranchId(b.id)} className="mt-1 accent-[var(--color-forest)]" />
                    <span className="min-w-0 text-sm">
                      <span className="block font-extrabold text-ink">{b.zone} <span className="text-xs font-semibold text-ink-soft">· {b.kind}</span></span>
                      <span className="block text-xs text-ink-soft">{b.name}{b.address ? ` · ${b.address}` : ""}</span>
                      <span className="block text-[11px] text-ink-soft">🕒 {b.hours}{b.phone ? ` · 📞 ${b.phone}` : ""}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="mt-4 grid gap-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                Nom du passager principal
              </span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex. Parvel Hyonga"
                className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none transition focus:border-orange focus:bg-paper"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                Téléphone (reçu SMS)
              </span>
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+237 6 99 00 11 22"
                className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none transition focus:border-orange focus:bg-paper"
              />
            </label>
          </div>

          <div className="mt-4 space-y-2.5">
            <Toggle
              checked={selfie}
              onChange={setSelfie}
              icon={<CameraIcon className="h-4 w-4" />}
              title="Vérification biométrique légère"
              text={`Selfie ${user.selfieRef ? `déjà enregistré (${user.selfieRef})` : "à prendre"} : il s'affiche au scan du QR à l'embarquement.`}
            />
            <Toggle
              checked={insurance}
              onChange={setInsurance}
              icon={<ShieldIcon className="h-4 w-4" />}
              title={`Assurance voyage · ${fcfa(trip.insuranceFcfa)} / billet`}
              text="Accident, vol de bagage, annulation médicale."
            />
            <Toggle
              checked={group}
              onChange={setGroup}
              icon={<UsersIcon className="h-4 w-4" />}
              title={`Mode voyage groupé · −${trip.groupDiscountPct} % dès 3 passagers`}
              text="Familles et groupes scolaires : places côte à côte garanties."
            />
            <Toggle
              checked={roundTrip}
              onChange={setRoundTrip}
              icon={<ChevronIcon className="h-4 w-4" />}
              title="Aller-retour"
              text="Double le montant et programme un rappel automatique 24 h avant chaque départ."
            />
            <Toggle
              checked={share}
              onChange={setShare}
              icon={<BellIcon className="h-4 w-4" />}
              title="Partager l'itinéraire avec un contact de confiance"
              text="Suivi en direct, notification automatique d'arrivée en ville."
            />
            {share && (
              <input
                value={trustedContact}
                onChange={(event) => setTrustedContact(event.target.value)}
                placeholder="Nom · numéro du contact de confiance"
                className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none transition focus:border-orange focus:bg-paper"
              />
            )}
          </div>

          {nutritionStops.length > 0 && (
            <div className="mt-5 rounded-2xl border border-orange/25 bg-orange/6 p-4">
              <p className="flex items-center gap-2 font-display text-sm font-extrabold text-ember">
                <MealIcon className="h-4 w-4" /> Commander un repas pour l'arrêt
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                Le restaurant partenaire connaît déjà l'heure d'arrivée du bus et le nombre de passagers : votre plat est
                prêt, l'arrêt reste court.
              </p>
              <div className="mt-3 grid gap-2">
                {nutritionStops.map((stop) => (
                  <button
                    key={stop.name}
                    type="button"
                    onClick={() => setMealStop(mealStop === stop.name ? "" : stop.name)}
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-bold transition",
                      mealStop === stop.name
                        ? "border-orange bg-paper text-ember"
                        : "border-ink/12 bg-paper/70 text-ink-soft hover:border-orange/50",
                    )}
                  >
                    <span>{stop.name}</span>
                    <span>T+{Math.floor(stop.etaMin / 60)}h{String(stop.etaMin % 60).padStart(2, "0")} · {stop.durationMin} min</span>
                  </button>
                ))}
              </div>
              {mealStop && (
                <div className="mt-3 grid gap-2">
                  {MEALS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setMealChoice(mealChoice === item.label ? "" : item.label)}
                      className={cn(
                        "flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition",
                        mealChoice === item.label
                          ? "border-forest bg-forest text-paper"
                          : "border-ink/12 bg-paper text-ink-soft hover:border-forest/50",
                      )}
                    >
                      <span>{item.label}</span>
                      <span>{fcfa(item.price)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ------------------------------ summary ------------------------ */}
        <div className="rounded-[28px] border border-ink/12 bg-ink p-5 text-sand sm:p-6">
          <h3 className="font-display text-sm font-extrabold uppercase tracking-[0.16em] text-sand/70">Récapitulatif</h3>
          <dl className="mt-4 space-y-2 text-sm">
            <Row label={`Sièges ${selected.length ? `· ${selected.join(", ")}` : "· aucun"}`} value={fcfa(unitPrice * selected.length)} />
            {frequentDiscount > 0 && <Row label="Réduction Voyageur fréquent (−10 %)" value={`− ${fcfa(frequentDiscount)}`} tone="gold" />}
            {group && selected.length >= 3 && <Row label={`Voyage groupé (−${trip.groupDiscountPct} %)`} value="inclus" tone="gold" />}
            {insurance && selected.length > 0 && <Row label={`Assurance × ${selected.length}`} value={fcfa(insuranceTotal)} />}
            {meal && <Row label={`Repas · ${meal.label}`} value={fcfa(meal.price)} />}
            {roundTrip && <Row label="Aller-retour (×2)" value={fcfa(roundTripTotal - subtotal)} />}
          </dl>
          <div className="mt-4 flex items-end justify-between border-t border-sand/15 pt-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sand/50">Total à payer</p>
              <p className="mt-1 font-display text-3xl font-extrabold leading-none text-paper">{fcfa(roundTripTotal)}</p>
              <p className="mt-1.5 text-[11px] text-sand/50">
                dont commission plateforme {fcfa(Math.round(trip.priceFcfa * Math.max(1, selected.length) * 0.05))}
              </p>
            </div>
            <span className="rounded-full border border-sand/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-sand/60">
              CinetPay
            </span>
          </div>

          {error && (
            <p className="mt-4 flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/15 p-3 text-xs font-semibold text-sand">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={submit}
            disabled={busy || !selected.length}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-orange px-6 py-3.5 font-display text-sm font-extrabold text-paper transition hover:bg-ember disabled:cursor-not-allowed disabled:bg-sand/20 disabled:text-sand/50"
          >
            {busy ? "Verrouillage des sièges…" : "Continuer vers le paiement"}
            {!busy && <ChevronIcon className="h-4 w-4" />}
          </button>
          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-snug text-sand/50">
            <LockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Les sièges sont verrouillés en base dès la validation : aucune surréservation possible. Un échec de paiement
            les libère immédiatement.
          </p>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "gold" }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={cn("text-sand/65", tone === "gold" && "text-gold")}>{label}</dt>
      <dd className={cn("font-display font-extrabold text-paper", tone === "gold" && "text-gold")}>{value}</dd>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  icon,
  title,
  text,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition",
        checked ? "border-forest/40 bg-forest/6" : "border-ink/10 bg-sand/40 hover:border-ink/25",
      )}
      aria-pressed={checked}
    >
      <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl", checked ? "bg-forest text-paper" : "bg-clay text-ink-soft")}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-sm font-extrabold leading-snug">{title}</span>
        <span className="mt-1 block text-xs leading-snug text-ink-soft">{text}</span>
      </span>
      <span
        className={cn(
          "mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition",
          checked ? "border-forest bg-forest text-paper" : "border-ink/25 bg-paper",
        )}
      >
        {checked && <CheckIcon className="h-3 w-3" />}
      </span>
    </button>
  );
}


