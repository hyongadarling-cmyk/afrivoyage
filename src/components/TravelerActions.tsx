"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertIcon,
  BellIcon,
  CameraIcon,
  CheckIcon,
  ChevronIcon,
  MealIcon,
  PhoneIcon,
  QrIcon,
  StarIcon,
  WalletIcon,
} from "@/components/Icons";
import { cn, fcfa, fmtDayLong, fmtTime } from "@/lib/utils";

export type ActionTrip = {
  id: number;
  origin: string;
  destination: string;
  departAt: string;
  arriveAt: string;
  agencyId: number;
  agencyName: string;
  stops: Array<{ name: string; kind: string; restaurant?: string }>;
};

export type ActionBooking = {
  id: number;
  ref: string;
  status: string;
  totalFcfa: number;
  tipFcfa: number;
  seats: string[];
  passengerName: string;
  trip: ActionTrip;
  ticketCode?: string;
};

const MEALS = [
  { label: "Poulet DG + bissap", price: 3500 },
  { label: "Ndolé + plantain mûr", price: 3000 },
  { label: "Brochettes + pain", price: 1500 },
];

const TIPS = [500, 1000, 2000, 5000];

type Panel = null | "meal" | "tip" | "review" | "sos";

export function BookingActions({ booking }: { booking: ActionBooking }) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [mealStop, setMealStop] = useState(booking.trip.stops.find((s) => s.kind === "nutrition")?.name ?? "");
  const [mealChoice, setMealChoice] = useState(MEALS[0].label);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const nutritionStops = booking.trip.stops.filter((s) => s.kind === "nutrition");
  const isPast = new Date(booking.trip.departAt).getTime() < Date.now();
  const isLive =
    !isPast && new Date(booking.trip.departAt).getTime() - Date.now() < 6 * 3600 * 1000 && booking.status === "confirmed";

  async function post(url: string, payload: unknown, okText: string) {
    setBusy(true);
    setMessage(null);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage({ tone: "error", text: data.error ?? "Action impossible." });
      return false;
    }
    setMessage({ tone: "ok", text: okText });
    setPanel(null);
    router.refresh();
    return true;
  }

  async function sos(kind: "sos" | "arret") {
    setBusy(true);
    let lat: number | undefined;
    let lng: number | undefined;
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 4000 }),
        );
        lat = position.coords.latitude;
        lng = position.coords.longitude;
      } catch {
        lat = undefined;
      }
    }
    const ok = await post(
      "/api/safety",
      { kind, bookingId: booking.id, lat, lng, message: kind === "arret" ? "Arrêt urgent demandé" : "SOS discret envoyé" },
      kind === "arret"
        ? "Arrêt urgent signalé au chauffeur, discrètement."
        : `SOS transmis${lat ? ` depuis ${lat.toFixed(4)}, ${lng?.toFixed(4)}` : ""} aux secours et à votre contact de confiance.`,
    );
    if (ok) setPanel(null);
  }

  return (
    <div className="rounded-[24px] border border-ink/12 bg-paper p-4">
      <div className="flex flex-wrap items-center gap-2">
        {booking.status === "pending" && (
          <Link
            href={`/paiement/${booking.id}`}
            className="inline-flex items-center gap-2 rounded-full bg-orange px-4 py-2 font-display text-xs font-extrabold text-paper transition hover:bg-ember"
          >
            <WalletIcon className="h-4 w-4" /> Payer maintenant
          </Link>
        )}
        {booking.ticketCode && (
          <Link
            href={`/billet/${booking.ticketCode}`}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 font-display text-xs font-extrabold text-paper transition hover:bg-moss"
          >
            <QrIcon className="h-4 w-4" /> Billet QR
          </Link>
        )}
        {nutritionStops.length > 0 && booking.status === "confirmed" && !isPast && (
          <ActionButton icon={<MealIcon className="h-4 w-4" />} label="Commander un repas" onClick={() => setPanel(panel === "meal" ? null : "meal")} />
        )}
        {isLive && (
          <ActionButton icon={<BellIcon className="h-4 w-4" />} label="Arrêt urgent" tone="warn" onClick={() => setPanel(panel === "sos" ? null : "sos")} />
        )}
        {isPast && booking.status !== "cancelled" && (
          <ActionButton icon={<StarIcon className="h-4 w-4" />} label="Noter l'agence" onClick={() => setPanel(panel === "review" ? null : "review")} />
        )}
        {(booking.status === "confirmed" || booking.status === "completed") && (
          <ActionButton
            icon={<WalletIcon className="h-4 w-4" />}
            label={booking.tipFcfa > 0 ? `Pourboire envoyé (${fcfa(booking.tipFcfa)})` : "Pourboire au chauffeur"}
            onClick={() => setPanel(panel === "tip" ? null : "tip")}
          />
        )}
        {(booking.status === "pending" || booking.status === "confirmed") && !isPast && (
          <ActionButton
            icon={<AlertIcon className="h-4 w-4" />}
            label="Annuler"
            tone="danger"
            onClick={() =>
              post(`/api/bookings/${booking.id}`, { action: "cancel" }, "Réservation annulée. Remboursement en cours selon le délai.")
            }
          />
        )}
      </div>

      {message && (
        <p
          className={cn(
            "mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold",
            message.tone === "ok" ? "border-forest/30 bg-forest/8 text-forest" : "border-danger/30 bg-danger/8 text-danger",
          )}
        >
          {message.tone === "ok" ? <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
          {message.text}
        </p>
      )}

      {panel === "meal" && (
        <div className="mt-4 rounded-2xl border border-orange/25 bg-orange/6 p-4">
          <p className="font-display text-sm font-extrabold text-ember">Repas prêt à l'arrêt</p>
          <p className="mt-1 text-xs text-ink-soft">
            Le restaurant connaît l'heure d'arrivée du bus et le nombre de passagers. Commission plateforme 15 %, prix
            identique pour vous.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {nutritionStops.map((stop) => (
              <button
                key={stop.name}
                type="button"
                onClick={() => setMealStop(stop.name)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-bold transition",
                  mealStop === stop.name ? "border-orange bg-orange text-paper" : "border-ink/12 bg-paper text-ink-soft",
                )}
              >
                {stop.name}
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-2">
            {MEALS.map((meal) => (
              <button
                key={meal.label}
                type="button"
                onClick={() => setMealChoice(meal.label)}
                className={cn(
                  "flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition",
                  mealChoice === meal.label ? "border-forest bg-forest text-paper" : "border-ink/12 bg-paper text-ink-soft",
                )}
              >
                <span>{meal.label}</span>
                <span>{fcfa(meal.price)}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busy || !mealStop}
            onClick={() => {
              const meal = MEALS.find((m) => m.label === mealChoice)!;
              const stop = nutritionStops.find((s) => s.name === mealStop);
              post(
                `/api/bookings/${booking.id}`,
                { action: "meal", stopName: mealStop, restaurant: stop?.restaurant ?? mealStop, meal: meal.label, priceFcfa: meal.price },
                `Repas commandé : ${meal.label} à ${mealStop}. Il sera prêt à l'arrêt.`,
              );
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-ember disabled:opacity-50"
          >
            Confirmer la commande <ChevronIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {panel === "tip" && (
        <div className="mt-4 rounded-2xl border border-forest/25 bg-forest/6 p-4">
          <p className="font-display text-sm font-extrabold text-forest">Pourboire numérique au chauffeur</p>
          <p className="mt-1 text-xs text-ink-soft">Transféré via Mobile Money à l'arrivée, 100 % reversé.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {TIPS.map((amount) => (
              <button
                key={amount}
                type="button"
                disabled={busy}
                onClick={() => post("/api/payments", { kind: "tip", bookingId: booking.id, amount, method: "mtn" }, `Pourboire de ${fcfa(amount)} transmis au chauffeur.`)}
                className="rounded-full border border-ink/12 bg-paper px-4 py-2 text-xs font-extrabold transition hover:border-forest hover:bg-forest hover:text-paper disabled:opacity-50"
              >
                {fcfa(amount)}
              </button>
            ))}
          </div>
        </div>
      )}

      {panel === "review" && (
        <div className="mt-4 rounded-2xl border border-gold/40 bg-gold/10 p-4">
          <p className="font-display text-sm font-extrabold">Noter {booking.trip.agencyName}</p>
          <div className="mt-2 flex gap-1.5">
            {[1, 2, 3, 4, 5].map((value) => (
              <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} étoiles`}>
                <StarIcon className={cn("h-6 w-6 transition", value <= rating ? "fill-gold text-gold" : "text-ink/25")} />
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
            placeholder="Ponctualité, confort, conduite, arrêts…"
            className="mt-3 w-full rounded-xl border border-ink/12 bg-paper p-3 text-sm outline-none transition focus:border-orange"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              post(
                "/api/reviews",
                { agencyId: booking.trip.agencyId, tripId: booking.trip.id, rating, comment },
                "Merci ! Votre avis alimente la note publique et le score de satisfaction de l'agence.",
              )
            }
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-moss disabled:opacity-50"
          >
            Publier mon avis
          </button>
        </div>
      )}

      {panel === "sos" && (
        <div className="mt-4 rounded-2xl border border-danger/30 bg-danger/8 p-4">
          <p className="font-display text-sm font-extrabold text-danger">Pendant le voyage</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            L'arrêt urgent prévient uniquement le chauffeur. Le SOS envoie votre position GPS aux secours (118), à la
            brigade routière et à votre contact de confiance — discrètement, sans alerte visible dans le bus.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => sos("arret")}
              className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-4 py-2 text-xs font-extrabold transition hover:border-orange hover:text-ember disabled:opacity-50"
            >
              <BellIcon className="h-4 w-4" /> Arrêt urgent (discret)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => sos("sos")}
              className="inline-flex items-center gap-2 rounded-full bg-danger px-4 py-2 text-xs font-extrabold text-paper transition hover:brightness-110 disabled:opacity-50"
            >
              <AlertIcon className="h-4 w-4" /> SOS + position GPS
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ActionButton({
  icon,
  label,
  onClick,
  tone = "neutral",
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  tone?: "neutral" | "warn" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-4 py-2 font-display text-xs font-extrabold transition",
        tone === "danger"
          ? "border-danger/30 bg-paper text-danger hover:bg-danger hover:text-paper"
          : tone === "warn"
            ? "border-gold/40 bg-gold/12 text-[#8a5c11] hover:bg-gold hover:text-ink"
            : "border-ink/12 bg-paper text-ink-soft hover:border-forest hover:text-forest",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

export function TicketTools({
  code,
  passenger,
  seat,
  origin,
  destination,
  departAt,
  agency,
  bookingRef,
}: {
  code: string;
  passenger: string;
  seat: string;
  origin: string;
  destination: string;
  departAt: string;
  agency: string;
  bookingRef: string;
}) {
  const [copied, setCopied] = useState(false);
  const start = new Date(departAt);
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    `UID:${code}@afrivoyage.cm`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART:${start.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTEND:${new Date(start.getTime() + 3600000).toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `SUMMARY:Bus ${origin} - ${destination} (${agency})`,
    `DESCRIPTION:Billet ${code} - siege ${seat} - passager ${passenger}`,
    `LOCATION:Gare ${agency}, ${origin}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${code} · ${origin} → ${destination} · ${fmtDayLong(departAt)} ${fmtTime(departAt)} · siège ${seat}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    const payload = {
      title: `Mon billet AfriVoyage — ${origin} → ${destination}`,
      text: `${agency} · ${fmtDayLong(departAt)} à ${fmtTime(departAt)} · siège ${seat} · réservation ${bookingRef}`,
      url: typeof window !== "undefined" ? window.location.href : "",
    };
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share(payload);
        return;
      } catch {
        /* annulé par l'utilisateur : on retombe sur la copie */
      }
    }
    await copy();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={share}
        className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-forest"
      >
        <PhoneIcon className="h-4 w-4" /> Partager (WhatsApp / SMS)
      </button>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-4 py-2.5 font-display text-xs font-extrabold text-ink-soft transition hover:border-orange hover:text-ember"
      >
        {copied ? <CheckIcon className="h-4 w-4 text-forest" /> : <QrIcon className="h-4 w-4" />}
        {copied ? "Copié" : "Copier le code"}
      </button>
      <a
        href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`}
        download={`afrivoyage-${code}.ics`}
        className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-4 py-2.5 font-display text-xs font-extrabold text-ink-soft transition hover:border-forest hover:text-forest"
      >
        <BellIcon className="h-4 w-4" /> Ajouter au calendrier
      </a>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-4 py-2.5 font-display text-xs font-extrabold text-ink-soft transition hover:border-forest hover:text-forest"
      >
        <CameraIcon className="h-4 w-4" /> Imprimer / PDF
      </button>
    </div>
  );
}
