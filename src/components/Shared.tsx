import Link from "next/link";
import {
  ClockIcon,
  PinIcon,
  ShieldIcon,
  SnowIcon,
  StarIcon,
  TvIcon,
  UsbIcon,
  UsersIcon,
  WifiIcon,
  ChevronIcon,
  CheckIcon,
} from "@/components/Icons";
import type { TripResult, ZoneAvailability } from "@/lib/data";
import { cn, durationLabel, fcfa, fmtTime, scoreColor, scoreVerdict, ZONE_LABELS } from "@/lib/utils";

const AMENITY_ICON: Record<string, typeof WifiIcon> = {
  clim: SnowIcon,
  wifi: WifiIcon,
  usb: UsbIcon,
  tv: TvIcon,
};

export const AMENITY_TEXT: Record<string, string> = {
  clim: "Clim",
  wifi: "Wi-Fi",
  usb: "USB",
  tv: "TV",
  inclinaison: "Sièges inclinables",
  calePied: "Repose-pieds",
  soutes: "Soutes 30 kg",
  eau: "Eau offerte",
};

export function Stars({ value, count, className }: { value: number; count?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span className="flex text-gold">
        {[1, 2, 3, 4, 5].map((index) => (
          <StarIcon
            key={index}
            className={cn("h-3.5 w-3.5", index <= Math.round(value) ? "fill-gold" : "fill-transparent opacity-35")}
          />
        ))}
      </span>
      <span className="text-xs font-bold text-ink">{value.toFixed(1)}</span>
      {count !== undefined && <span className="text-xs text-ink-soft">({count.toLocaleString("fr-FR")})</span>}
    </span>
  );
}

export function AmenityChips({ items, max = 5 }: { items: string[]; max?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.slice(0, max).map((item) => {
        const Icon = AMENITY_ICON[item];
        return (
          <span
            key={item}
            className="inline-flex items-center gap-1 rounded-full border border-ink/10 bg-paper px-2.5 py-1 text-[11px] font-semibold text-ink-soft"
          >
            {Icon ? <Icon className="h-3.5 w-3.5 text-forest" /> : <CheckIcon className="h-3 w-3 text-forest" />}
            {AMENITY_TEXT[item] ?? item}
          </span>
        );
      })}
    </div>
  );
}

export function SafetyDial({
  score,
  size = 92,
  caption,
  className,
}: {
  score: number;
  size?: number;
  caption?: string;
  className?: string;
}) {
  const radius = size / 2 - 8;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(100, score)) / 100;
  const color = scoreColor(score);
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(20,32,26,.12)" strokeWidth="7" fill="none" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)" }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-center leading-none">
            <p className="font-display font-extrabold" style={{ color, fontSize: size * 0.26 }}>
              {score}
            </p>
            <p className="text-[9px] font-bold uppercase tracking-widest text-ink-soft">/100</p>
          </div>
        </div>
      </div>
      {caption !== undefined && (
        <div>
          <p className="flex items-center gap-1.5 font-display text-sm font-bold" style={{ color }}>
            <ShieldIcon className="h-4 w-4" />
            {scoreVerdict(score)}
          </p>
          <p className="mt-1 max-w-[22ch] text-xs leading-snug text-ink-soft">{caption}</p>
        </div>
      )}
    </div>
  );
}

export function ZoneMeter({ zones, compact = false }: { zones: ZoneAvailability; compact?: boolean }) {
  const order = ["avant", "milieu", "arriere"];
  return (
    <div className={cn("grid gap-2", compact ? "grid-cols-3" : "grid-cols-1 sm:grid-cols-3")}>
      {order.map((zone) => {
        const data = zones[zone];
        if (!data) return null;
        const pct = data.total ? Math.round((data.free / data.total) * 100) : 0;
        const closed = data.closed;
        return (
          <div
            key={zone}
            className={cn(
              "rounded-xl border px-3 py-2 transition",
              closed ? "border-danger/30 bg-danger/6" : "border-ink/10 bg-paper hover:border-forest/40",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                {compact ? zone : ZONE_LABELS[zone]}
              </span>
              <span className={cn("text-xs font-extrabold", closed ? "text-danger" : "text-forest")}>
                {closed ? "Complète" : `${data.free}/${data.total}`}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/10">
              <div
                className={cn("h-full rounded-full transition-all duration-700", closed ? "bg-danger" : "bg-forest")}
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Pill({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "orange" | "green" | "gold" | "danger" | "sky";
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: "border-ink/12 bg-paper text-ink-soft",
    orange: "border-orange/30 bg-orange/12 text-ember",
    green: "border-forest/25 bg-forest/10 text-forest",
    gold: "border-gold/40 bg-gold/15 text-[#8a5c11]",
    danger: "border-danger/30 bg-danger/10 text-danger",
    sky: "border-sky/25 bg-sky/10 text-sky",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  text,
  align = "left",
}: {
  eyebrow: string;
  title: React.ReactNode;
  text?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center")}>
      <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-orange">
        <span className="h-px w-8 bg-orange" />
        {eyebrow}
      </p>
      <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-4xl md:text-[2.9rem]">
        {title}
      </h2>
      {text && <p className="mt-4 text-base leading-relaxed text-ink-soft">{text}</p>}
    </div>
  );
}

export function TripCard({ trip }: { trip: TripResult }) {
  const soldOut = trip.seatsFree === 0;
  return (
    <Link
      href={`/trajet/${trip.id}`}
      className={cn(
        "card-lift group relative block overflow-hidden rounded-3xl border border-ink/10 bg-paper p-5 shadow-[0_18px_40px_-34px_rgba(20,32,26,.7)]",
        soldOut && "opacity-70",
      )}
    >
      <div
        className="absolute inset-y-0 left-0 w-1.5 transition-all duration-300 group-hover:w-2.5"
        style={{ backgroundColor: trip.agency.color }}
      />
      <div className="flex flex-wrap items-start justify-between gap-4 pl-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl font-display text-xs font-extrabold text-paper"
              style={{ backgroundColor: trip.agency.color }}
            >
              {trip.agency.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-ink">{trip.agency.name}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <Stars value={trip.agency.rating} count={trip.agency.reviewCount} />
                {trip.agency.certified && (
                  <span className="rounded-full bg-forest/12 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-forest">
                    🏅 Certifiée
                  </span>
                )}
                {trip.agency.boostLevel > 0 && (
                  <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#8a5c11]">
                    Boost {trip.agency.boostLevel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className="text-center">
              <p className="font-display text-2xl font-extrabold leading-none text-ink">{fmtTime(trip.departAt)}</p>
              <p className="mt-1 text-xs font-semibold text-ink-soft">{trip.origin}</p>
              {trip.departure && (
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-ember">{trip.departure.zone}</p>
              )}
            </div>
            <div className="relative flex-1 px-1">
              <svg viewBox="0 0 120 24" className="h-6 w-full" preserveAspectRatio="none">
                <path
                  d="M2 12h116"
                  stroke="rgba(20,32,26,.25)"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                  className="group-hover:[animation:var(--animate-dash)]"
                />
                <circle cx="2" cy="12" r="3.4" fill="#116530" />
                <circle cx="118" cy="12" r="3.4" fill="#FF6E00" />
              </svg>
              <p className="text-center text-[11px] font-bold text-ink-soft">
                {durationLabel(trip.departAt, trip.arriveAt)} · {trip.distanceKm} km
              </p>
            </div>
            <div className="text-center">
              <p className="font-display text-2xl font-extrabold leading-none text-ink">{fmtTime(trip.arriveAt)}</p>
              <p className="mt-1 text-xs font-semibold text-ink-soft">{trip.destination}</p>
              {trip.arrival && (
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-forest">{trip.arrival.zone}</p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <AmenityChips items={trip.vehicle.amenities} max={4} />
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-soft">
              <UsersIcon className="h-3.5 w-3.5" />
              {soldOut ? "Complet — liste d'attente" : `${trip.seatsFree} places libres`}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-soft">
              <ClockIcon className="h-3.5 w-3.5" />
              {trip.vehicle.label}
            </span>
            {trip.departure && (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange/10 px-2.5 py-1 text-[11px] font-extrabold text-ember">
                <PinIcon className="h-3 w-3" /> Guichet {trip.departure.zone} · {trip.departure.city}
              </span>
            )}
          </div>

          {trip.coTripAgencyName && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-sky/10 px-2.5 py-1 text-[11px] font-semibold text-sky">
              🤝 Co-voiturage inter-agences — recette partagée
            </p>
          )}
        </div>

        <div className="flex min-w-[150px] flex-col items-end gap-3">
          <SafetyDial score={trip.safetyScore} size={72} />
          <div className="text-right">
            <p className="font-display text-2xl font-extrabold leading-none text-ink">{fcfa(trip.priceFcfa)}</p>
            <p className="mt-1 text-[11px] text-ink-soft">par passager · assurance +500</p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold text-paper transition",
              soldOut ? "bg-ink-soft" : "bg-orange group-hover:bg-ember",
            )}
          >
            {soldOut ? "Liste d'attente" : "Réserver"}
            <ChevronIcon className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function StatBlock({
  value,
  label,
  hint,
  tone = "ink",
}: {
  value: string;
  label: string;
  hint?: string;
  tone?: "ink" | "orange" | "green";
}) {
  const tones = { ink: "text-ink", orange: "text-orange", green: "text-forest" };
  return (
    <div className="rounded-2xl border border-ink/10 bg-paper/70 p-4">
      <p className={cn("font-display text-3xl font-extrabold leading-none", tones[tone])}>{value}</p>
      <p className="mt-2 text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">{label}</p>
      {hint && <p className="mt-1.5 text-xs leading-snug text-ink-soft/80">{hint}</p>}
    </div>
  );
}

export function StopTimeline({ stops }: { stops: TripResult["stops"] }) {
  if (!stops.length) {
    return <p className="text-sm text-ink-soft">Trajet direct, sans arrêt prévu.</p>;
  }
  return (
    <ol className="relative space-y-5 border-l border-dashed border-ink/20 pl-6">
      {stops.map((stop) => (
        <li key={stop.name} className="relative">
          <span
            className={cn(
              "absolute -left-[31px] top-1 grid h-5 w-5 place-items-center rounded-full border-2 border-paper",
              stop.kind === "nutrition" ? "bg-orange" : stop.kind === "pipi" ? "bg-forest" : "bg-sky",
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-paper" />
          </span>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-sm font-bold text-ink">{stop.name}</p>
            <p className="text-xs font-bold text-ink-soft">
              T+{Math.floor(stop.etaMin / 60)}h{String(stop.etaMin % 60).padStart(2, "0")} · {stop.durationMin} min
            </p>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {stop.amenities.map((item) => (
              <span key={item} className="rounded-full bg-clay/60 px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                {item}
              </span>
            ))}
          </div>
          {stop.kind === "nutrition" && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-orange/10 px-2 py-1 text-[11px] font-semibold text-ember">
              <PinIcon className="h-3 w-3" /> Restaurant prévenu du nombre de passagers — commande possible depuis l'app
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
