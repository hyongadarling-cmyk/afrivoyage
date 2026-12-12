import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SeatPicker } from "@/components/SeatPicker";
import { Reveal } from "@/components/Reveal";
import { AmenityChips, Pill, SafetyDial, Stars, StopTimeline } from "@/components/Shared";
import {
  AlertIcon,
  BusIcon,
  CameraIcon,
  ChevronIcon,
  ClockIcon,
  GaugeIcon,
  MealIcon,
  PinIcon,
  RouteIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/Icons";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { branches, neighborhoods } from "@/db/schema";
import { MapView, type MapMarker } from "@/components/MapView";
import { branchPos, cityCoords, directionsUrl } from "@/lib/geo";
import { agencyReviews, getTrip, getTripSeats } from "@/lib/data";
import { currentUser } from "@/lib/auth";
import { cn, durationLabel, fcfa, fmtDayLong, fmtTime, relativeDay, scoreColor } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const trip = await getTrip(Number(id));
  if (!trip) return { title: "Trajet introuvable — AfriVoyage" };
  return {
    title: `${trip.origin} → ${trip.destination} · ${trip.agency.name} — AfriVoyage`,
    description: `Départ ${fmtTime(trip.departAt)}, arrivée ${fmtTime(trip.arriveAt)}, ${fcfa(trip.priceFcfa)}, score sécurité ${trip.safetyScore}/100.`,
  };
}

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trip = await getTrip(Number(id));
  if (!trip) notFound();

  const originBranches = await db
    .select({ id: branches.id, name: branches.name, zone: branches.zone, city: branches.city, lat: branches.lat, lng: branches.lng, kind: branches.kind, address: branches.address, hours: branches.hours, phone: branches.phone })
    .from(branches)
    .where(and(eq(branches.agencyId, trip.agency.id), eq(branches.city, trip.origin)))
    .orderBy(desc(branches.isMain), asc(branches.zone));
  const hoods = await db.select().from(neighborhoods).where(eq(neighborhoods.city, trip.origin)).catch(() => []);
  const departPts = originBranches.map((b) => ({ b, pos: branchPos(b, hoods) })).filter((x): x is { b: (typeof originBranches)[number]; pos: { lat: number; lng: number } } => x.pos !== null);
  const oc = cityCoords(trip.origin), dc = cityCoords(trip.destination);
  const mapMarkers: MapMarker[] = [
    ...(departPts.length ? departPts.map((x) => ({ ...x.pos, label: `Départ · ${x.b.name}` })) : oc ? [{ lat: oc[0], lng: oc[1], label: `Départ · ${trip.origin}` }] : []),
    ...(dc ? [{ lat: dc[0], lng: dc[1], label: `Arrivée · ${trip.destination}`, color: "#f26a1b" }] : []),
  ];
  const [seats, user, reviewRows] = await Promise.all([
    getTripSeats(trip.id),
    currentUser(),
    agencyReviews(trip.agency.id, 4),
  ]);

  const telemetry = trip.telemetry;
  const pickerUser = user
    ? {
        id: user.id,
        name: user.name,
        phone: user.phone,
        frequentMember: user.frequentMember,
        trustedContactName: user.trustedContactName,
        trustedContactPhone: user.trustedContactPhone,
        selfieRef: user.selfieRef,
      }
    : null;

  return (
    <div className="pb-24 lg:pb-10">
      {/* hero trajet */}
      <section className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-forest to-moss text-sand lg:rounded-none">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage: `radial-gradient(90% 80% at 12% 0%, ${trip.agency.color}44 0%, transparent 58%), radial-gradient(70% 70% at 92% 10%, rgba(17,101,48,.55) 0%, transparent 60%)`,
          }}
        />
        <div className="relative mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-12">
          <nav className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-sand/45">
            <Link href="/" className="transition hover:text-orange">Accueil</Link>
            <ChevronIcon className="h-3 w-3" />
            <Link href="/recherche" className="transition hover:text-orange">Trajets</Link>
            <ChevronIcon className="h-3 w-3" />
            <span className="text-sand/70">{trip.origin} → {trip.destination}</span>
          </nav>

          <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_.6fr] lg:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className="grid h-11 w-11 place-items-center rounded-2xl font-display text-sm font-extrabold text-paper"
                  style={{ backgroundColor: trip.agency.color }}
                >
                  {trip.agency.initials}
                </span>
                <div>
                  <p className="font-display text-sm font-extrabold text-paper">{trip.agency.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Stars value={trip.agency.rating} count={trip.agency.reviewCount} className="[&_span]:text-sand/70" />
                    {trip.agency.certified && <Pill tone="green">🏅 Agence certifiée</Pill>}
                    <Pill tone="neutral" className="border-sand/20 bg-sand/10 text-sand/70">
                      Rang {trip.agency.monthlyRank ?? "–"} ce mois-ci
                    </Pill>
                  </div>
                </div>
              </div>

              <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-paper sm:text-5xl">
                {trip.origin} <span className="text-orange">→</span> {trip.destination}
              </h1>
              <p className="mt-3 text-sm text-sand/65">
                {relativeDay(trip.departAt)} · {fmtDayLong(trip.departAt)} · {trip.originRegion} vers{" "}
                {trip.destinationRegion}
              </p>

              <div className="mt-7 flex flex-wrap items-end gap-x-10 gap-y-5">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sand/45">Départ</p>
                  <p className="font-display text-4xl font-extrabold leading-none text-paper">{fmtTime(trip.departAt)}</p>
                  <p className="mt-1.5 text-xs text-sand/60">{trip.origin}</p>
                </div>
                <div className="min-w-[140px] flex-1">
                  <svg viewBox="0 0 200 28" className="h-7 w-full" preserveAspectRatio="none">
                    <path d="M6 14h188" stroke="rgba(247,243,236,.28)" strokeWidth="2" strokeDasharray="7 7" />
                    <circle cx="6" cy="14" r="4.5" fill="#116530" />
                    <circle cx="194" cy="14" r="4.5" fill="#FF6E00" />
                  </svg>
                  <p className="mt-1 text-center text-xs font-bold text-sand/60">
                    {durationLabel(trip.departAt, trip.arriveAt)} · {trip.distanceKm} km · {trip.stops.length} arrêt(s)
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sand/45">Arrivée</p>
                  <p className="font-display text-4xl font-extrabold leading-none text-paper">{fmtTime(trip.arriveAt)}</p>
                  <p className="mt-1.5 text-xs text-sand/60">{trip.destination}</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sand/45">Prix / passager</p>
                  <p className="font-display text-3xl font-extrabold leading-none text-gold">{fcfa(trip.priceFcfa)}</p>
                  <p className="mt-1.5 text-xs text-sand/60">assurance +{fcfa(trip.insuranceFcfa)}</p>
                </div>
              </div>
            </div>

            <div className="rounded-[26px] border border-sand/15 bg-ink/45 p-5 backdrop-blur">
              <SafetyDial score={trip.safetyScore} size={110} />
              <p className="mt-4 font-display text-base font-extrabold text-paper">Score sécurité prédictif</p>
              <p className="mt-2 text-xs leading-relaxed text-sand/65">
                Calculé à partir de la vitesse moyenne, des freinages brusques, des déviations d'itinéraire et des heures
                de conduite sans pause sur les 30 derniers trajets de ce bus.
              </p>
              {telemetry && (
                <dl className="mt-4 grid grid-cols-2 gap-2 text-[11px] font-bold text-sand/60">
                  <span className="rounded-lg bg-sand/8 px-2 py-1.5">Vitesse moy. {telemetry.avgSpeed} km/h</span>
                  <span className="rounded-lg bg-sand/8 px-2 py-1.5">Freinages {telemetry.hardBrakes}</span>
                  <span className="rounded-lg bg-sand/8 px-2 py-1.5">Alertes vitesse {telemetry.overspeed}</span>
                  <span className="rounded-lg bg-sand/8 px-2 py-1.5">Sans pause {telemetry.hoursNoBreak} h</span>
                </dl>
              )}
              <Link
                href="/securite"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-orange transition hover:text-gold"
              >
                Comment c'est calculé <ChevronIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        {/* bus + chauffeur */}
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <Reveal className="lg:col-span-2">
            <div className="h-full rounded-[28px] border border-ink/12 bg-paper p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">Le bus & le chauffeur</p>
                  <h2 className="mt-2 font-display text-2xl font-extrabold">{trip.vehicle.label}</h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    Catégorie {trip.vehicle.category} · {trip.vehicle.capacity} places · plaque{" "}
                    <span className="font-bold text-ink">{trip.vehicle.plate}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Pill tone="green">{trip.seatsFree} places libres</Pill>
                  <Pill tone="orange">Départ {fmtTime(trip.departAt)}</Pill>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-[auto_1fr]">
                <div className="relative h-32 w-32 overflow-hidden rounded-2xl border border-ink/10">
                  <img
                    src={trip.vehicle.driverPhoto ?? undefined}
                    alt={`Chauffeur ${trip.vehicle.driverName}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute bottom-0 left-0 right-0 bg-ink/80 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide text-paper">
                    Photo affichée au scan
                  </span>
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold">{trip.vehicle.driverName}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-ink-soft">
                    <span className="inline-flex items-center gap-1">
                      <Stars value={trip.vehicle.driverRating} /> sur {trip.vehicle.driverTrips} trajets
                    </span>
                    <span>au volant depuis {trip.vehicle.driverSince}</span>
                    <span className={cn("inline-flex items-center gap-1", trip.vehicle.fatigueAlerts > 2 ? "text-danger" : "text-forest")}>
                      <CameraIcon className="h-3.5 w-3.5" />
                      {trip.vehicle.fatigueAlerts} alerte(s) fatigue
                    </span>
                  </p>
                  <div className="mt-3">
                    <AmenityChips items={trip.vehicle.amenities} max={7} />
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                    Photo du chauffeur et plaque visibles avant le départ, comme le demande la procédure de confiance. Le
                    bus dispose d'une caméra frontale de détection de somnolence et d'un limiteur de vitesse par zone
                    dangereuse.
                  </p>
                </div>
              </div>

              {trip.coTripAgencyName && (
                <div className="mt-5 flex items-start gap-3 rounded-2xl border border-sky/30 bg-sky/8 p-4">
                  <UsersIcon className="mt-0.5 h-5 w-5 shrink-0 text-sky" />
                  <div>
                    <p className="font-display text-sm font-extrabold text-sky">Départ fusionné (co-voiturage inter-agences)</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                      {trip.agency.name} et {trip.coTripAgencyName} avaient peu de passagers sur ce corridor : elles
                      partagent un seul bus et se répartissent la recette à {trip.coTripRevenueShare ?? 50} %. Moins de bus
                      à moitié vides, départ maintenu.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </Reveal>

          <Reveal delay={90}>
            <div className="h-full rounded-[28px] border border-ink/12 bg-paper p-6">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-forest">
                <MealIcon className="h-4 w-4" /> Arrêts pipi & nutrition
              </p>
              <div className="mt-5">
                <StopTimeline stops={trip.stops} />
              </div>
              {mapMarkers.length > 0 && (
                <div className="mt-6">
                  <p className="mb-2 font-display text-sm font-extrabold">Carte du trajet</p>
                  <MapView markers={mapMarkers} line={oc && dc ? [oc, dc] : undefined} liveTripId={trip.id} road height={240} hoods={hoods.filter((h) => h.lat != null && h.lng != null).map((h) => ({ name: h.name, lat: h.lat as number, lng: h.lng as number }))} />
                  {departPts[0] && <a href={directionsUrl(departPts[0].pos.lat, departPts[0].pos.lng)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex rounded-full border border-forest px-4 py-2 text-xs font-extrabold text-forest">Itinéraire vers le point de départ</a>}
                </div>
              )}
              <div className="mt-6 rounded-2xl border border-dashed border-ink/20 bg-sand/50 p-4">
                <p className="flex items-center gap-2 font-display text-sm font-extrabold">
                  <ClockIcon className="h-4 w-4 text-orange" /> Rappel automatique
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                  24 h avant le départ, puis 45 minutes avant l'embarquement. Vos contacts de confiance reçoivent une
                  notification quand le bus entre en ville.
                </p>
              </div>
            </div>
          </Reveal>
        </div>

        {/* seat picker */}
        <div className="mt-8 scroll-mt-28" id="sieges">
          <Reveal>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold tracking-tight">
                Plan du bus & réservation
              </h2>
              <p className="text-xs font-semibold text-ink-soft">
                Disponibilité par zone mise à jour en temps réel · {seats.filter((s) => s.status === "free").length} places
                libres sur {seats.length}
              </p>
            </div>
          </Reveal>
          <SeatPicker trip={trip} seats={seats} user={pickerUser} branches={originBranches} />
        </div>

        {/* avis */}
        <div className="mt-10 grid gap-6 lg:grid-cols-[1.3fr_.7fr]">
          <Reveal>
            <div className="rounded-[28px] border border-ink/12 bg-paper p-6">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">
                Avis vérifiés sur {trip.agency.name}
              </p>
              <ul className="mt-4 space-y-4">
                {reviewRows.map((review) => (
                  <li key={review.id} className="border-b border-ink/8 pb-4 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <Stars value={review.rating} />
                      <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">{review.authorName}</span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">“{review.comment}”</p>
                  </li>
                ))}
                {reviewRows.length === 0 && (
                  <li className="text-sm text-ink-soft">Aucun avis publié pour le moment sur cette agence.</li>
                )}
              </ul>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="space-y-4">
              <div className="rounded-[28px] border border-ink/12 bg-clay/40 p-6">
                <p className="flex items-center gap-2 font-display text-sm font-extrabold">
                  <ShieldIcon className="h-4 w-4 text-forest" /> Pendant le voyage
                </p>
                <ul className="mt-3 space-y-2.5 text-sm text-ink-soft">
                  {[
                    { icon: AlertIcon, text: "Bouton SOS discret : position GPS envoyée aux secours et à votre famille." },
                    { icon: GaugeIcon, text: "Alerte agence en temps réel si le chauffeur dépasse la limite en zone dangereuse." },
                    { icon: RouteIcon, text: "Arrêt urgent : signalez un besoin au chauffeur sans déranger tout le bus." },
                    { icon: BusIcon, text: "Notification d'arrivée automatique à vos contacts quand le bus entre en ville." },
                  ].map((item) => (
                    <li key={item.text} className="flex gap-2.5">
                      <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
                      <span className="leading-snug">{item.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[28px] border border-ink/12 bg-paper p-6">
                <p className="flex items-center gap-2 font-display text-sm font-extrabold">
                  <PinIcon className="h-4 w-4 text-forest" /> Points d'embarquement
                </p>
                {trip.departure ? (
                  <div className="mt-2 space-y-2.5">
                    <p className="font-display text-sm font-extrabold text-ink">{trip.departure.name}</p>
                    <p className="text-xs leading-relaxed text-ink-soft">
                      Zone <span className="font-bold text-ember">{trip.departure.zone}</span> · {trip.departure.city} ·{" "}
                      {trip.departure.address}
                    </p>
                    <p className="text-xs text-ink-soft">
                      Guichets : {trip.departure.counters} · horaires {trip.departure.hours} ·{" "}
                      <a href={`tel:${trip.departure.phone}`} className="font-bold text-forest hover:text-orange">
                        {trip.departure.phone}
                      </a>
                    </p>
                    {trip.departure.lat && trip.departure.lng && (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${trip.departure.lat},${trip.departure.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-forest/35 px-3 py-1.5 text-[11px] font-extrabold text-forest transition hover:bg-forest hover:text-paper"
                      >
                        Ouvrir le GPS du guichet
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                    Gare {trip.agency.city ?? trip.origin} — guichet {trip.agency.initials}. Présentez-vous 30 minutes
                    avant le départ avec votre QR code et une pièce d'identité.
                  </p>
                )}
                {trip.arrival && (
                  <p className="mt-3 border-t border-ink/8 pt-3 text-xs leading-relaxed text-ink-soft">
                    <span className="font-bold text-forest">Arrivée :</span> {trip.arrival.name} — zone {trip.arrival.zone},{" "}
                    {trip.arrival.city} ({trip.arrival.hours}).
                  </p>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>

      {/* barre collante mobile */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/12 bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-display text-lg font-extrabold leading-none" style={{ color: scoreColor(trip.safetyScore) }}>
              {fcfa(trip.priceFcfa)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-ink-soft">
              {trip.seatsFree > 0 ? `${trip.seatsFree} places libres` : "Complet — liste d'attente"} · sécurité {trip.safetyScore}/100
            </p>
          </div>
          <a
            href="#sieges"
            className="rounded-full bg-orange px-5 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
          >
            Choisir mes sièges
          </a>
        </div>
      </div>
    </div>
  );
}
