import Link from "next/link";
import { redirect } from "next/navigation";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { trips } from "@/db/schema";
import { EnRouteCard } from "@/components/EnRouteCard";
import { BookingActions } from "@/components/TravelerActions";
import { Reveal } from "@/components/Reveal";
import { Pill } from "@/components/Shared";
import { BellIcon, ChevronIcon, QrIcon, SparkIcon, TrophyIcon, WalletIcon } from "@/components/Icons";
import { currentUser } from "@/lib/auth";
import { userBookings, userNotifications } from "@/lib/data";
import { cn, durationLabel, fcfa, fmtDayLong, fmtTime, relativeDay } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, { label: string; tone: "green" | "orange" | "danger" | "sky" | "neutral" }> = {
  pending: { label: "En attente de paiement", tone: "orange" },
  confirmed: { label: "Confirmé", tone: "green" },
  completed: { label: "Voyage effectué", tone: "sky" },
  cancelled: { label: "Annulé", tone: "danger" },
  waitlisted: { label: "Liste d'attente", tone: "neutral" },
};

export default async function MyTripsPage() {
  const user = await currentUser();
  if (!user) redirect("/connexion?next=%2Fmes-voyages");

  const [rows, notes] = await Promise.all([userBookings(user.id), userNotifications(user.id)]);
  const tripIds = rows.map((row) => row.tripId);
  const stopRows = tripIds.length
    ? await db.select({ id: trips.id, stops: trips.stops, agencyId: trips.agencyId }).from(trips).where(inArray(trips.id, tripIds))
    : [];
  const stopsByTrip = new Map(stopRows.map((t) => [t.id, t.stops]));

  const withTrips = rows.map((row) => ({
    id: row.booking.id,
    ref: row.booking.ref,
    status: row.booking.status,
    totalFcfa: row.booking.totalFcfa,
    tipFcfa: row.booking.tipFcfa,
    seats: row.booking.seatLabels,
    passengerName: row.booking.passengerName,
    trip: {
      id: row.tripId,
      origin: row.origin,
      destination: row.destination,
      departAt: row.departAt.toISOString(),
      arriveAt: row.arriveAt.toISOString(),
      agencyId: row.agencyName ? (stopRows.find((s) => s.id === row.tripId)?.agencyId ?? 0) : 0,
      agencyName: row.agencyName,
      stops: stopsByTrip.get(row.tripId) ?? [],
    },
    ticketCode: row.tickets[0]?.code,
    ticketStatus: row.tickets[0]?.status,
    meals: row.meals,
    departAt: row.departAt,
    arriveAt: row.arriveAt,
    agencyInitials: row.agencyInitials,
    agencyColor: row.agencyColor,
    vehicleLabel: row.vehicleLabel,
    plate: row.plate,
    createdAt: row.booking.createdAt,
  }));

  const now = Date.now();
  const upcoming = withTrips.filter((b) => b.status !== "cancelled" && new Date(b.trip.departAt).getTime() >= now);
  const past = withTrips.filter((b) => b.status !== "cancelled" && new Date(b.trip.departAt).getTime() < now);
  const cancelled = withTrips.filter((b) => b.status === "cancelled");
  const nextTrip = 10 - (user.tripsCount % 10);
  const unread = notes.filter((n) => !n.read).length;

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-6 rounded-3xl bg-gradient-to-br from-forest to-moss p-5 text-white shadow-xl shadow-ink/10 sm:p-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange">Mon portefeuille de voyages</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Bonjour {user.name.split(" ")[0]} 👋
          </h1>
          <p className="mt-2 text-sm text-white/80">
            Tous vos billets, réservations, repas commandés et alertes de sécurité au même endroit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/recherche"
            className="inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
          >
            Nouveau trajet <ChevronIcon className="h-4 w-4" />
          </Link>
          <Link
            href="/assistant"
            className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-5 py-2.5 font-display text-sm font-extrabold transition hover:border-forest hover:text-forest"
          >
            <SparkIcon className="h-4 w-4" /> AfriVoyage IA
          </Link>
        </div>
      </header>

      <div className="mb-6"><EnRouteCard userId={user.id} /></div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          icon={<TrophyIcon className="h-5 w-5" />}
          value={`${user.loyaltyPoints} pts`}
          label="AfriRewards"
          hint={`${nextTrip} voyage${nextTrip > 1 ? "s" : ""} avant le trajet offert · ${user.tripsCount} trajets validés`}
        />
        <Card
          icon={<QrIcon className="h-5 w-5" />}
          value={String(rows.filter((r) => r.booking.status === "confirmed").length)}
          label="Billets actifs"
          hint="QR unique par passager, scanné à l'entrée du bus"
        />
        <Card
          icon={<WalletIcon className="h-5 w-5" />}
          value={fcfa(rows.reduce((sum, r) => sum + r.booking.totalFcfa, 0))}
          label="Volume dépensé"
          hint="Mobile Money & carte via CinetPay"
        />
        <Card
          icon={<BellIcon className="h-5 w-5" />}
          value={String(notes.length)}
          label={`Notifications${unread ? ` · ${unread} nouvelles` : ""}`}
          hint="Rappels 24 h, places libérées, alertes sécurité"
        />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.55fr_.45fr] lg:items-start">
        <div className="space-y-10">
          <Section title="À venir" count={upcoming.length}>
            {upcoming.length === 0 ? (
              <EmptyState text="Aucun voyage à venir. Dites à AfriVoyage IA où vous devez être et à quelle heure." />
            ) : (
              upcoming.map((booking, index) => <BookingCard key={booking.id} booking={booking} index={index} />)
            )}
          </Section>

          <Section title="Historique" count={past.length}>
            {past.length === 0 ? (
              <EmptyState text="Vos voyages effectués apparaîtront ici, avec la notation de l'agence." />
            ) : (
              past.map((booking, index) => <BookingCard key={booking.id} booking={booking} index={index} />)
            )}
          </Section>

          {cancelled.length > 0 && (
            <Section title="Annulés & paiements échoués" count={cancelled.length}>
              {cancelled.map((booking, index) => (
                <BookingCard key={booking.id} booking={booking} index={index} />
              ))}
            </Section>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-28">
          <div className="rounded-[26px] border border-ink/12 bg-paper p-5">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
              <BellIcon className="h-4 w-4 text-orange" /> Fil de notifications
            </p>
            <ul className="mt-4 space-y-3">
              {notes.map((note) => (
                <li key={note.id} className="rounded-2xl border border-ink/10 bg-sand/50 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-sm font-extrabold leading-snug">{note.title}</p>
                    <span className="shrink-0 rounded-full bg-clay px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-ink-soft">
                      {note.channel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{note.body}</p>
                </li>
              ))}
              {notes.length === 0 && <li className="text-sm text-ink-soft">Aucune notification pour l'instant.</li>}
            </ul>
          </div>

          <div className="rounded-[26px] border border-forest/25 bg-forest/8 p-5">
            <p className="flex items-center gap-2 font-display text-sm font-extrabold text-forest">
              <TrophyIcon className="h-4 w-4" /> Abonnement Voyageur fréquent
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              {user.frequentMember
                ? "Actif : −10 % automatiques et accès aux zones premium 24 h avant l'ouverture au grand public."
                : "2 500 FCFA/mois : −10 % automatiques, accès prioritaire aux zones avant, partage d'itinéraire permanent."}
            </p>
            <Link
              href="/profil"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-forest transition hover:text-orange"
            >
              Gérer dans mon profil <ChevronIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

type CardBooking = {
  id: number;
  ref: string;
  status: string;
  totalFcfa: number;
  tipFcfa: number;
  seats: string[];
  passengerName: string;
  trip: {
    id: number;
    origin: string;
    destination: string;
    departAt: string;
    arriveAt: string;
    agencyId: number;
    agencyName: string;
    stops: Array<{ name: string; kind: string; etaMin: number; durationMin: number; amenities: string[]; restaurant?: string }>;
  };
  ticketCode?: string;
  ticketStatus?: string;
  meals: Array<{ id: number; meal: string; stopName: string; priceFcfa: number; status: string }>;
  departAt: Date;
  arriveAt: Date;
  agencyInitials: string;
  agencyColor: string;
  vehicleLabel: string;
  plate: string;
  createdAt: Date;
};

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-3">
        <h2 className="font-display text-xl font-extrabold tracking-tight">{title}</h2>
        <span className="rounded-full bg-clay px-2.5 py-0.5 text-xs font-extrabold text-ink-soft">{count}</span>
        <span className="h-px flex-1 bg-ink/10" />
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-[24px] border border-dashed border-ink/20 bg-paper/60 p-8 text-center text-sm text-ink-soft">
      {text}
    </div>
  );
}

function Card({ icon, value, label, hint }: { icon: React.ReactNode; value: string; label: string; hint: string }) {
  return (
    <div className="rounded-[24px] border border-ink/12 bg-paper p-5">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange/12 text-ember">{icon}</span>
      <p className="mt-3 font-display text-2xl font-extrabold leading-none">{value}</p>
      <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{label}</p>
      <p className="mt-1.5 text-xs leading-snug text-ink-soft/80">{hint}</p>
    </div>
  );
}

function BookingCard({ booking, index }: { booking: CardBooking; index: number }) {
  const status = STATUS_LABEL[booking.status] ?? STATUS_LABEL.pending;
  const ticketChecked = booking.ticketStatus === "checked";
  return (
    <Reveal delay={Math.min(index * 70, 280)}>
      <article className="overflow-hidden rounded-[26px] border border-ink/12 bg-paper shadow-[0_24px_50px_-42px_rgba(20,32,26,.7)]">
        <div className="flex flex-wrap items-start gap-4 p-5">
          <span
            className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl font-display text-sm font-extrabold text-paper"
            style={{ backgroundColor: booking.agencyColor }}
          >
            {booking.agencyInitials}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-extrabold">
                {booking.trip.origin} <span className="text-orange">→</span> {booking.trip.destination}
              </h3>
              <Pill tone={status.tone}>{status.label}</Pill>
              {ticketChecked && <Pill tone="green">✓ Embarqué</Pill>}
            </div>
            <p className="mt-1.5 text-sm text-ink-soft">
              {relativeDay(booking.departAt)} {fmtDayLong(booking.departAt)} · {fmtTime(booking.departAt)} →{" "}
              {fmtTime(booking.arriveAt)} ({durationLabel(booking.departAt, booking.arriveAt)})
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              {booking.trip.agencyName} · {booking.vehicleLabel} · {booking.plate} · sièges{" "}
              <span className="font-bold text-ink">{booking.seats.join(", ")}</span> · {booking.passengerName}
            </p>
            {booking.meals.length > 0 && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-orange/10 px-2.5 py-1 text-[11px] font-bold text-ember">
                🍽 {booking.meals.map((meal) => `${meal.meal} — ${meal.stopName}`).join(" · ")}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="font-display text-xl font-extrabold leading-none">{fcfa(booking.totalFcfa)}</p>
            {booking.tipFcfa > 0 && <p className="mt-1 text-[11px] font-bold text-forest">+ {fcfa(booking.tipFcfa)} de pourboire</p>}
            <p className="mt-1 font-mono text-[10px] text-ink-soft">{booking.ref}</p>
          </div>
        </div>

        <div className={cn("border-t border-ink/8 bg-sand/40 p-4")}>
          <BookingActions
            booking={{
              id: booking.id,
              ref: booking.ref,
              status: booking.status,
              totalFcfa: booking.totalFcfa,
              tipFcfa: booking.tipFcfa,
              seats: booking.seats,
              passengerName: booking.passengerName,
              trip: booking.trip,
              ticketCode: booking.ticketCode,
            }}
          />
        </div>
      </article>
    </Reveal>
  );
}
