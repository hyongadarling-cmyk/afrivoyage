import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, gte } from "drizzle-orm";
import { db } from "@/db";
import { reviews } from "@/db/schema";
import { SearchPanel } from "@/components/SearchPanel";
import { AssistantPreview } from "@/components/AssistantPreview";
import { Counter } from "@/components/Counter";
import { Reveal } from "@/components/Reveal";
import {
  AmenityChips,
  Pill,
  SafetyDial,
  SectionTitle,
  Stars,
  ZoneMeter,
} from "@/components/Shared";
import {
  AlertIcon,
  BellIcon,
  BusIcon,
  CameraIcon,
  CheckIcon,
  ChevronIcon,
  GaugeIcon,
  LockIcon,
  MealIcon,
  PhoneIcon,
  PinIcon,
  QrIcon,
  RouteIcon,
  ShieldIcon,
  SparkIcon,
  TrophyIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/Icons";
import { agencyRanking, listCities, platformStats, popularCorridors, searchTrips } from "@/lib/data";
import { listEvents, listPartners, networkVolumes } from "@/lib/partners";
import { AgencyLogo } from "@/components/Logos";
import { InstallButton } from "@/components/InstallApp";
import { BusSideView } from "@/components/Scene3D";
import { MEDIA } from "@/lib/media";
import { cn, durationLabel, fcfa, fmtTime, relativeDay, scoreColor, toInputDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const jar = await cookies();
  if (!jar.get("av_session") && !jar.get("av_seen")) redirect("/bienvenue");
  const [cities, stats, corridors, ranking, board, partnerRows, eventRows, volumes] = await Promise.all([
    listCities(),
    platformStats(),
    popularCorridors(),
    agencyRanking(),
    searchTrips({ sort: "horaire" }),
    listPartners(),
    listEvents(),
    networkVolumes(),
  ]);
  const hotels = partnerRows.filter((partner) => partner.kind === "hotel").slice(0, 2);
  const restaurants = partnerRows.filter((partner) => partner.kind === "restaurant").slice(0, 2);
  const nextEvents = eventRows.slice(0, 3);
  const liveBoard = board.slice(0, 7);
  const sample = board.find((t) => t.telemetry) ?? board[0];
  const reviewRows = await db
    .select()
    .from(reviews)
    .where(gte(reviews.rating, 4))
    .orderBy(desc(reviews.createdAt))
    .limit(9);
  const agencyNameById = new Map(ranking.map((a) => [a.id, a.name]));
  const destinations = cities.slice(0, 6);
  const popularRoutes = corridors.slice(0, 4).map((c) => `${c.origin} → ${c.destination}`);

  return (
    <>
      <style>{`
        @keyframes riseIn { from { transform: translateY(115%); opacity: 0 } to { transform: none; opacity: 1 } }
        .rise-line { display: block; overflow: hidden; }
        .rise-line > span { display: block; animation: riseIn .95s cubic-bezier(.2,.85,.2,1) both; }
        @keyframes boardIn { from { transform: translateX(18px); opacity: 0 } to { transform: none; opacity: 1 } }
        .board-row { animation: boardIn .7s cubic-bezier(.2,.85,.2,1) both; }
        @keyframes roadFlow { to { stroke-dashoffset: -320 } }
        .road-flow { animation: roadFlow 14s linear infinite; }
      `}</style>

      {/* ---------------------------------------------------------------- */}
      {/*  HERO — tableau des départs en direct                             */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden bg-moss text-sand">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(120% 90% at 8% 0%, rgba(255,110,0,.42) 0%, transparent 55%), radial-gradient(90% 80% at 96% 12%, rgba(17,101,48,.9) 0%, transparent 60%)",
          }}
        />
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.16]" />
        <img
          src="/hero-bg.webp"
          alt="Autocar AfriVoyage sur une route africaine au coucher du soleil"
          fetchPriority="high"
          decoding="async"
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] w-full object-cover object-[50%_40%] sm:h-[640px]"
          style={{
            WebkitMaskImage: "linear-gradient(to bottom, #000 62%, transparent)",
            maskImage: "linear-gradient(to bottom, #000 62%, transparent)",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-moss/50 via-moss/25 to-transparent" />

        <div className="relative mx-auto max-w-[1240px] px-4 pb-16 pt-10 sm:px-6 lg:pb-24 lg:pt-14">
          <div className="mb-8 overflow-hidden rounded-2xl border border-sand/15 bg-ink/35 py-2 backdrop-blur">
            <div className="flex w-max gap-8" style={{ animation: "var(--animate-marquee)" }}>
              {[0, 1].map((duplicate) => (
                <div key={duplicate} className="flex shrink-0 items-center gap-8 text-xs font-bold uppercase tracking-[0.16em] text-sand/70">
                  {corridors.concat(corridors).map((corridor, index) => (
                    <span key={`${duplicate}-${index}`} className="flex items-center gap-2">
                      <span className="text-orange">●</span>
                      {corridor.origin} → {corridor.destination}
                      <span className="text-sand/45">dès {fcfa(corridor.price)}</span>
                      <span style={{ color: scoreColor(corridor.safety) }}>score {corridor.safety}</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="grid items-start gap-12 lg:grid-cols-[1.05fr_.95fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-sand/25 bg-sand/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold">
                <PinIcon className="h-3.5 w-3.5" /> Cameroun · {cities.length} villes · {ranking.length} agences partenaires
              </p>
              <h1 className="mt-5 font-display text-[2.6rem] font-extrabold leading-[1.02] tracking-tight text-paper sm:text-6xl lg:text-[4.1rem]">
                <span className="rise-line">
                  <span style={{ animationDelay: "60ms" }}>Le bus africain,</span>
                </span>
                <span className="rise-line">
                  <span style={{ animationDelay: "180ms" }} className="text-orange">
                    enfin maîtrisé.
                  </span>
                </span>
                <span className="rise-line">
                  <span style={{ animationDelay: "300ms" }} className="text-[0.62em] font-semibold text-sand/80">
                    Réservez, payez en Mobile Money, montez avec un QR.
                  </span>
                </span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-sand/75">
                Plus de carnets papier, plus de bousculade à l'embarquement, plus de billets revendus au bord de la
                route. AfriVoyage donne à chaque agence un vrai outil numérique et à chaque voyageur une place
                garantie, un siège choisi par zone et un score de sécurité visible avant de payer.
              </p>

              <div className="mt-8">
                <SearchPanel
                  cities={cities.map((c) => ({ name: c.name, region: c.region }))}
                  initial={{ date: toInputDate(new Date(Date.now() + 86400000)) }}
                  popular={popularRoutes}
                />
              </div>

              <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { value: stats.bookings, suffix: "", label: "réservations" },
                  { value: stats.tickets, suffix: "", label: "billets QR émis" },
                  { value: stats.avgSafety, suffix: "/100", label: "score sécurité moyen" },
                  { value: stats.trips, suffix: "", label: "départs programmés" },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-sand/15 bg-ink/25 px-4 py-3 backdrop-blur">
                    <dd className="font-display text-2xl font-extrabold leading-none text-paper">
                      <Counter value={item.value} suffix={item.suffix} />
                    </dd>
                    <dt className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-sand/55">
                      {item.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>

            {/* Live departure board */}
            <div className="relative">
              <div className="rounded-[26px] border border-sand/15 bg-ink/55 p-4 shadow-[0_50px_90px_-50px_rgba(0,0,0,.9)] backdrop-blur-xl sm:p-5">
                <div className="flex items-center justify-between border-b border-sand/12 pb-3">
                  <p className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-[0.16em] text-sand/80">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-orange" />
                    </span>
                    Départs en direct
                  </p>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-sand/45">
                    Places par zone · temps réel
                  </span>
                </div>
                <ul className="mt-3 divide-y divide-sand/8">
                  {liveBoard.map((trip, index) => (
                    <li key={trip.id}>
                      <Link
                        href={`/trajet/${trip.id}`}
                        className="board-row group flex items-center gap-3 px-1 py-3 transition hover:bg-sand/5"
                        style={{ animationDelay: `${index * 90}ms` }}
                      >
                        <div className="w-14 shrink-0">
                          <p className="font-display text-lg font-extrabold leading-none text-paper">{fmtTime(trip.departAt)}</p>
                          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-sand/45">
                            {relativeDay(trip.departAt)}
                          </p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-sand">
                            {trip.origin} <span className="text-orange">→</span> {trip.destination}
                          </p>
                          <p className="mt-0.5 flex items-center gap-2 truncate text-[11px] text-sand/55">
                            <span
                              className="grid h-4 w-4 shrink-0 place-items-center rounded text-[8px] font-extrabold text-paper"
                              style={{ backgroundColor: trip.agency.color }}
                            >
                              {trip.agency.initials}
                            </span>
                            {trip.agency.name} · {durationLabel(trip.departAt, trip.arriveAt)}
                          </p>
                        </div>
                        <div className="hidden w-24 shrink-0 sm:block">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-sand/45">Places</p>
                          <p className={cn("font-display text-sm font-extrabold", trip.seatsFree > 6 ? "text-gold" : "text-danger")}>
                            {trip.seatsFree > 0 ? `${trip.seatsFree} libres` : "Complet"}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-display text-base font-extrabold leading-none text-paper">
                            {fcfa(trip.priceFcfa).replace(" FCFA", "")}
                          </p>
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-wide" style={{ color: scoreColor(trip.safetyScore) }}>
                            sécurité {trip.safetyScore}
                          </p>
                        </div>
                        <ChevronIcon className="h-4 w-4 shrink-0 text-sand/30 transition group-hover:translate-x-1 group-hover:text-orange" />
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/recherche"
                  className="mt-4 flex items-center justify-center gap-2 rounded-full bg-orange py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
                >
                  Voir tous les départs
                  <ChevronIcon className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {[
                  { icon: QrIcon, title: "QR par passager", text: "Scanné à l'entrée, avec photo de contrôle" },
                  { icon: WalletIcon, title: "MoMo & Orange", text: "Reçu SMS même hors connexion" },
                  { icon: ShieldIcon, title: "SOS discret", text: "Position GPS aux secours et à la famille" },
                ].map((item) => (
                  <div key={item.title} className="rounded-2xl border border-sand/12 bg-ink/35 p-3 backdrop-blur">
                    <item.icon className="h-5 w-5 text-gold" />
                    <p className="mt-2 font-display text-xs font-extrabold text-paper">{item.title}</p>
                    <p className="mt-1 text-[11px] leading-snug text-sand/60">{item.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  PARCOURS EN 4 TEMPS                                              */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <SectionTitle
            eyebrow="Le tunnel de réservation"
            title={
              <>
                De chez vous au siège du bus,{" "}
                <span className="text-orange">sans passer par le guichet</span>
              </>
            }
            text="Un parcours pensé pour les connexions irrégulières : chaque étape produit une preuve — réservation, paiement, billet, embarquement — stockée dans votre espace et dans celui de l'agence."
          />
        </Reveal>

        <div className="relative mt-14">
          <svg viewBox="0 0 1200 90" className="absolute left-0 top-8 hidden h-20 w-full lg:block" preserveAspectRatio="none">
            <path
              d="M20 60C220 10 420 90 600 45s380 20 580-25"
              fill="none"
              stroke="rgba(20,32,26,.16)"
              strokeWidth="3"
              strokeDasharray="14 12"
              className="road-flow"
            />
          </svg>
          <ol className="relative grid gap-8 lg:grid-cols-4">
            {[
              {
                icon: RouteIcon,
                step: "01",
                title: "Je compare les trajets",
                text: "Ville, date, nombre de passagers. Prix, horaires, durée, confort, note de l'agence et score sécurité s'affichent côte à côte.",
              },
              {
                icon: UsersIcon,
                step: "02",
                title: "Je choisis ma zone et mon siège",
                text: "Plan visuel du bus, places libres par zone en temps réel. Zone complète ? Elle se ferme et propose une compensation.",
              },
              {
                icon: WalletIcon,
                step: "03",
                title: "Je paie en Mobile Money",
                text: "MTN MoMo, Orange Money ou carte via CinetPay. Récapitulatif relu avant paiement, reçu instantané par SMS.",
              },
              {
                icon: QrIcon,
                step: "04",
                title: "Je monte avec mon QR",
                text: "Un QR unique par passager, scanné avec la photo prise à la réservation. Zéro fraude, zéro bousculade.",
              },
            ].map((item, index) => (
              <Reveal key={item.step} delay={index * 110} as="li">
                <div className="group relative h-full rounded-3xl border border-ink/10 bg-paper p-6 transition hover:border-orange/40 hover:shadow-[0_30px_60px_-40px_rgba(20,32,26,.7)]">
                  <span className="absolute right-5 top-4 font-display text-4xl font-extrabold text-clay transition group-hover:text-orange/25">
                    {item.step}
                  </span>
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest text-paper transition group-hover:bg-orange">
                    <item.icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-5 font-display text-lg font-extrabold leading-snug">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  ZONES DU BUS — sticky two column                                 */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden border-y border-ink/10 bg-clay/40">
        <div className="mx-auto grid max-w-[1240px] gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[.9fr_1.1fr] lg:py-28">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionTitle
              eyebrow="Le bus découpé en zones"
              title={
                <>
                  Avant, milieu, arrière :{" "}
                  <span className="text-forest">vous savez exactement ce qui reste</span>
                </>
              }
              text="Fini le « il reste peut-être une place ». Chaque zone affiche son nombre exact de places disponibles, mis à jour à chaque réservation et à chaque annulation."
            />
            <ul className="mt-8 space-y-4">
              {[
                {
                  icon: LockIcon,
                  title: "Fermeture automatique",
                  text: "Quand une zone est complète, elle se ferme à la vente et propose une compensation : −1 000 FCFA sur une autre zone ou embarquement prioritaire.",
                },
                {
                  icon: BellIcon,
                  title: "Liste d'attente par zone",
                  text: "Vous surveillez la zone avant ? Dès qu'une place se libère, un SMS part automatiquement, avec 30 minutes pour confirmer.",
                },
                {
                  icon: TrophyIcon,
                  title: "Voyageur fréquent : 24 h d'avance",
                  text: "Les membres abonnés accèdent aux zones premium un jour avant l'ouverture au grand public, avec −10 % appliqués automatiquement.",
                },
                {
                  icon: UsersIcon,
                  title: "Voyage groupé",
                  text: "Familles et groupes scolaires : tarif réduit automatique et places côte à côte garanties sur la même zone.",
                },
              ].map((item, index) => (
                <Reveal key={item.title} delay={index * 90} as="li">
                  <div className="flex gap-4 rounded-2xl border border-ink/10 bg-paper p-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange/12 text-ember">
                      <item.icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-extrabold">{item.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>

          <Reveal>
            <div className="rounded-[30px] border border-ink/12 bg-paper p-5 shadow-[0_40px_80px_-56px_rgba(20,32,26,.8)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/8 pb-4">
                <div>
                  <p className="font-display text-sm font-extrabold uppercase tracking-[0.16em] text-ink-soft">
                    Plan du bus · {sample?.vehicle.label ?? "Car VIP"}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {sample ? `${sample.origin} → ${sample.destination} · ${fmtTime(sample.departAt)}` : "Exemple de car"}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold text-ink-soft">
                  <span className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-md border border-forest bg-forest/25" /> libre
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-md bg-danger/70" /> pris
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-md bg-orange" /> votre choix
                  </span>
                </div>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-[auto_1fr]">
                <BusSeatPreview zones={sample?.zones ?? {}} />
                <div className="space-y-4">
                  {sample && <ZoneMeter zones={sample.zones} />}
                  <div className="rounded-2xl border border-orange/25 bg-orange/8 p-4">
                    <p className="flex items-center gap-2 font-display text-sm font-extrabold text-ember">
                      <TrophyIcon className="h-4 w-4" /> Zone avant fermée à la vente publique
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                      Ouverture aux membres Voyageur fréquent 24 h avant, puis compensation proposée aux autres :
                      réduction de 1 000 FCFA en zone milieu ou embarquement prioritaire.
                    </p>
                    <Link
                      href={sample ? `/trajet/${sample.id}` : "/recherche"}
                      className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-forest underline decoration-orange/40 underline-offset-4 transition hover:text-orange"
                    >
                      Ouvrir le plan de sièges réel <ChevronIcon className="h-4 w-4" />
                    </Link>
                  </div>
                  <div className="rounded-2xl border border-ink/10 bg-sand/60 p-4">
                    <p className="font-display text-sm font-extrabold">Niveau de confort du bus</p>
                    <div className="mt-2.5">
                      <AmenityChips items={sample?.vehicle.amenities ?? ["clim", "wifi", "usb", "tv"]} max={6} />
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                      Chauffeur {sample?.vehicle.driverName ?? "expérimenté"} · {sample?.vehicle.driverTrips ?? 0} trajets
                      au compteur · note {sample?.vehicle.driverRating ?? 4.8}/5 · plaque visible avant le départ.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  LA PIÈCE MAÎTRESSE — score sécurité prédictif                     */}
      {/* ---------------------------------------------------------------- */}
      <section id="securite-preview" className="relative overflow-hidden bg-ink text-sand">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(80% 60% at 80% 10%, rgba(255,110,0,.28) 0%, transparent 60%), radial-gradient(70% 70% at 10% 90%, rgba(17,101,48,.55) 0%, transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-28">
          <Reveal>
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-orange">
              <span className="h-px w-8 bg-orange" />
              La pièce maîtresse
            </p>
            <h2 className="mt-4 max-w-4xl font-display text-3xl font-extrabold leading-[1.06] tracking-tight text-paper sm:text-5xl">
              La notation prédictive des risques,{" "}
              <span className="shimmer-text">trajet par trajet</span>
            </h2>
            <p className="mt-5 max-w-3xl text-base leading-relaxed text-sand/70">
              L'application collecte silencieusement la vitesse moyenne, les freinages brusques, les déviations
              d'itinéraire et les heures de conduite sans pause. Elle en tire un score de sécurité lisible avant de
              réserver. Les agences dangereuses se voient. Les sérieuses sont récompensées. Le régulateur dispose enfin
              de données pour tout le secteur.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_1.15fr]">
            <Reveal>
              <div className="rounded-[28px] border border-sand/14 bg-sand/6 p-6 backdrop-blur">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-sand/50">
                  Exemple réel · {sample?.origin} → {sample?.destination}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-6">
                  <SafetyDial score={sample?.safetyScore ?? 92} size={140} />
                  <div>
                    <p className="font-display text-xl font-extrabold text-paper">
                      Score sécurité {sample?.safetyScore ?? 92}/100
                    </p>
                    <p className="mt-2 max-w-xs text-sm leading-relaxed text-sand/70">
                      Chauffeur expérimenté ({sample?.vehicle.driverTrips ?? 0} trajets), {sample?.telemetry?.overspeed ?? 0}{" "}
                      dépassement(s) de vitesse et {sample?.telemetry?.hardBrakes ?? 0} freinage(s) brusque(s) sur les
                      30 derniers trajets.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full border border-sand/20 px-3 py-1 text-[11px] font-bold text-sand/70">
                        {sample?.agency.name}
                      </span>
                      {sample?.agency.certified && (
                        <span className="rounded-full border border-gold/40 bg-gold/15 px-3 py-1 text-[11px] font-extrabold text-gold">
                          🏅 Agence certifiée
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-7 space-y-3">
                  {[
                    { label: "Vitesse moyenne", value: `${sample?.telemetry?.avgSpeed ?? 74} km/h`, pct: (sample?.telemetry?.avgSpeed ?? 74) / 120 },
                    { label: "Freinages brusques", value: `${sample?.telemetry?.hardBrakes ?? 2}`, pct: ((sample?.telemetry?.hardBrakes ?? 2) / 14) },
                    { label: "Alertes vitesse en zone dangereuse", value: `${sample?.telemetry?.overspeed ?? 0}`, pct: ((sample?.telemetry?.overspeed ?? 0) / 16) },
                    { label: "Déviations d'itinéraire", value: `${sample?.telemetry?.deviations ?? 0}`, pct: ((sample?.telemetry?.deviations ?? 0) / 3) },
                    { label: "Heures sans pause", value: `${sample?.telemetry?.hoursNoBreak ?? 2} h`, pct: ((sample?.telemetry?.hoursNoBreak ?? 2) / 6) },
                  ].map((metric) => (
                    <div key={metric.label}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-xs font-semibold text-sand/60">{metric.label}</span>
                        <span className="font-display text-sm font-extrabold text-paper">{metric.value}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand/12">
                        <div
                          className="h-full rounded-full transition-all duration-1000"
                          style={{
                            width: `${Math.max(3, Math.min(100, metric.pct * 100))}%`,
                            backgroundColor: metric.pct > 0.6 ? "#D9432F" : metric.pct > 0.3 ? "#F2A93B" : "#1FA971",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>

            <div className="space-y-6">
              <Reveal delay={90}>
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    {
                      icon: CameraIcon,
                      title: "Fatigue détectée par caméra",
                      text: "Caméra frontale : somnolence détectée → alarme cabine immédiate et alerte agence. Le compteur de micro-sommeils alimente le score du chauffeur.",
                    },
                    {
                      icon: GaugeIcon,
                      title: "Vitesse limite par zone",
                      text: "Descente de Mbanga, virages de Bangangté, traversées de marché : la limite est adaptée et l'agence est alertée en temps réel.",
                    },
                    {
                      icon: AlertIcon,
                      title: "Alerte accident automatique",
                      text: "Bus immobile plus de 15 minutes en pleine route → familles des passagers et secours alertés avec la dernière position GPS.",
                    },
                    {
                      icon: ShieldIcon,
                      title: "Fiche forces de l'ordre",
                      text: "Plaque, chauffeur, liste des passagers, itinéraire : accessible instantanément en cas d'accident ou de disparition.",
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="group rounded-2xl border border-sand/14 bg-ink/40 p-5 transition hover:border-orange/45 hover:bg-ink/60"
                    >
                      <item.icon className="h-6 w-6 text-orange transition group-hover:scale-110" />
                      <p className="mt-3 font-display text-sm font-extrabold text-paper">{item.title}</p>
                      <p className="mt-2 text-[13px] leading-relaxed text-sand/65">{item.text}</p>
                    </div>
                  ))}
                </div>
              </Reveal>

              <Reveal delay={160}>
                <div className="overflow-hidden rounded-[26px] border border-sand/14 bg-ink/40">
                  <div className="flex items-center justify-between border-b border-sand/12 px-5 py-3.5">
                    <p className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-sand/80">
                      Risque par corridor
                    </p>
                    <Link href="/securite" className="text-xs font-bold text-orange transition hover:text-gold">
                      Tout le tableau →
                    </Link>
                  </div>
                  <table className="w-full text-left text-sm">
                    <thead className="text-[10px] uppercase tracking-[0.14em] text-sand/45">
                      <tr>
                        <th className="px-5 py-2.5 font-bold">Corridor</th>
                        <th className="px-3 py-2.5 font-bold">Départs</th>
                        <th className="px-3 py-2.5 font-bold">Dès</th>
                        <th className="px-5 py-2.5 text-right font-bold">Score moyen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {corridors.map((corridor) => (
                        <tr key={`${corridor.origin}-${corridor.destination}`} className="border-t border-sand/8">
                          <td className="px-5 py-3 font-semibold text-sand">
                            {corridor.origin} <span className="text-orange">→</span> {corridor.destination}
                          </td>
                          <td className="px-3 py-3 text-sand/60">{corridor.departures}</td>
                          <td className="px-3 py-3 text-sand/60">{fcfa(corridor.price)}</td>
                          <td className="px-5 py-3 text-right">
                            <span className="font-display font-extrabold" style={{ color: scoreColor(corridor.safety) }}>
                              {corridor.safety}/100
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  PAIEMENT — les 4 accidents éliminés                              */}
      {/* ---------------------------------------------------------------- */}
      <section className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <Reveal>
            <div className="relative">
              <div className="overflow-hidden rounded-[32px] border border-ink/10 shadow-[0_50px_90px_-60px_rgba(20,32,26,.9)]">
                <img loading="lazy" decoding="async"
                  src={MEDIA.mobilePay}
                  alt="Voyageuse payant son billet avec son téléphone"
                  className="h-[420px] w-full object-cover transition duration-[1.4s] hover:scale-105 sm:h-[520px]"
                  style={{ animation: "var(--animate-kenburns)" }}
                />
              </div>
              <div className="absolute -bottom-6 -right-3 w-[260px] rounded-3xl border border-ink/12 bg-paper p-4 shadow-[0_30px_60px_-32px_rgba(20,32,26,.7)] sm:-right-6">
                <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
                  <PhoneIcon className="h-3.5 w-3.5 text-forest" /> SMS reçu · hors data
                </p>
                <p className="mt-2 font-mono text-[11px] leading-relaxed text-ink">
                  AfriVoyage: paiement MTN MoMo de 12 500 FCFA confirme. Reservation AV-8F2KQ9PL. Siege A2 zone avant.
                  QR envoye. Bon voyage!
                </p>
                <p className="mt-2 text-[10px] font-semibold text-ink-soft">Opérateur : CinetPay · réf. CP-8F2KQ9PL</p>
              </div>
            </div>
          </Reveal>

          <div>
            <Reveal>
              <SectionTitle
                eyebrow="Payer dans l'app, pas au bord de la route"
                title={
                  <>
                    Quatre « accidents » que nous{" "}
                    <span className="text-orange">supprimons</span>
                  </>
                }
                text="Chaque paiement externe est une fenêtre ouverte sur la fraude. En ramenant la transaction dans l'application, on élimine quatre familles de problèmes concrets."
              />
            </Reveal>
            <ol className="mt-9 space-y-4">
              {[
                {
                  n: "01",
                  title: "Accidents de fraude",
                  text: "Faux sites, agents qui encaissent sans émettre de billet, paiement non lié au bon trajet. Ici : un seul canal, un QR infalsifiable, une vérification biométrique légère à l'embarquement.",
                },
                {
                  n: "02",
                  title: "Accidents opérationnels",
                  text: "Mauvaise date, nom mal orthographié, siège inexistant. Le récapitulatif est relu avant paiement et les sièges sont verrouillés en base au moment de la réservation.",
                },
                {
                  n: "03",
                  title: "Accidents de paiement",
                  text: "Débité mais pas de billet. Le statut transactionnel est explicite : en attente, confirmé, échoué. Un échec libère immédiatement les sièges, un succès émet les billets dans la seconde.",
                },
                {
                  n: "04",
                  title: "Accidents de support",
                  text: "Impossible de prouver la transaction. Un ticket = une preuve : reçu SMS, référence CinetPay, historique complet et centre d'aide pré-rempli avec les données de la réservation.",
                },
              ].map((item, index) => (
                <Reveal key={item.n} delay={index * 80} as="li">
                  <div className="group flex gap-5 rounded-2xl border border-ink/10 bg-paper p-5 transition hover:border-forest/35">
                    <span className="font-display text-2xl font-extrabold text-clay transition group-hover:text-orange">
                      {item.n}
                    </span>
                    <div>
                      <p className="font-display text-base font-extrabold">{item.title}</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/recherche"
                className="inline-flex items-center gap-2 rounded-full bg-orange px-6 py-3 font-display text-sm font-extrabold text-paper shadow-[0_16px_30px_-16px_rgba(255,110,0,.9)] transition hover:bg-ember"
              >
                Réserver un trajet <ChevronIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/connexion"
                className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-6 py-3 font-display text-sm font-extrabold text-ink transition hover:border-forest hover:text-forest"
              >
                <LockIcon className="h-4 w-4" /> Créer mon compte voyageur
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  DESTINATIONS — postcards                                         */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden border-y border-ink/10 bg-paper/60">
        <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-24">
          <Reveal>
            <SectionTitle
              eyebrow="Douze villes desservies"
              title={
                <>
                  Où partez-vous <span className="text-forest">ce week-end</span> ?
                </>
              }
              text="Chaque destination affiche ses départs, ses agences et le score sécurité moyen du corridor."
            />
          </Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((city, index) => {
              const corridor = corridors.find((c) => c.destination === city.name || c.origin === city.name);
              const rotation = [-1.6, 1.2, -0.8, 1.5, -1.2, 0.9][index % 6];
              return (
                <Reveal key={city.name} delay={index * 70}>
                  <Link
                    href={`/recherche?to=${encodeURIComponent(city.name)}`}
                    className="group relative block overflow-hidden rounded-[26px] border border-ink/10 bg-ink shadow-[0_30px_60px_-40px_rgba(20,32,26,.9)] transition-all duration-500 hover:!rotate-0 hover:shadow-[0_40px_80px_-40px_rgba(20,32,26,.8)]"
                    style={{ transform: `rotate(${rotation}deg)` }}
                  >
                    <img
                      src={city.image ?? MEDIA.roadHills}
                      alt={`${city.name}, ${city.region ?? "Cameroun"}`}
                      className="h-64 w-full object-cover opacity-90 transition duration-[1.6s] group-hover:scale-110 group-hover:opacity-100"
                      style={{ animation: "var(--animate-kenburns)", animationDelay: `${index * 400}ms` }}
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/25 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-5">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">
                        {city.region} · Cameroun
                      </p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-paper">{city.name}</p>
                      <p className="mt-1 text-xs leading-snug text-sand/70">{city.blurb}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {corridor && (
                          <>
                            <Pill tone="orange">dès {fcfa(corridor.price)}</Pill>
                            <Pill tone="green">{corridor.departures} départs</Pill>
                            <span
                              className="rounded-full px-2.5 py-1 text-[11px] font-extrabold text-paper"
                              style={{ backgroundColor: scoreColor(corridor.safety) }}
                            >
                              sécurité {corridor.safety}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  CLASSEMENT DES AGENCES                                           */}
      {/* ---------------------------------------------------------------- */}
      <section className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <SectionTitle
            eyebrow="Transparence publique"
            title={
              <>
                Le classement mensuel des agences,{" "}
                <span className="text-orange">publié pour tout le monde</span>
              </>
            }
            text="Ponctualité, sécurité, satisfaction : trois notes calculées à partir des données réelles de conduite et des avis vérifiés. Le badge « Agence certifiée » se perd automatiquement au-delà de 8 alertes vitesse dans le mois."
          />
        </Reveal>

        <Reveal delay={80}>
          <div className="mt-10 overflow-x-auto rounded-[26px] border border-ink/12 bg-paper thin-scroll">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="border-b border-ink/10 bg-clay/40 text-[10px] uppercase tracking-[0.14em] text-ink-soft">
                <tr>
                  <th className="px-5 py-3.5 font-extrabold">Rang</th>
                  <th className="px-4 py-3.5 font-extrabold">Agence</th>
                  <th className="px-4 py-3.5 font-extrabold">Note voyageurs</th>
                  <th className="px-4 py-3.5 font-extrabold">Ponctualité</th>
                  <th className="px-4 py-3.5 font-extrabold">Sécurité</th>
                  <th className="px-4 py-3.5 font-extrabold">Caution</th>
                  <th className="px-5 py-3.5 text-right font-extrabold">Statut</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((agency) => (
                  <tr key={agency.id} className="border-b border-ink/6 transition last:border-0 hover:bg-sand/70">
                    <td className="px-5 py-4">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-ink font-display text-xs font-extrabold text-paper">
                        {agency.monthlyRank ?? "–"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="grid h-9 w-9 place-items-center rounded-xl font-display text-xs font-extrabold text-paper"
                          style={{ backgroundColor: agency.color }}
                        >
                          {agency.initials}
                        </span>
                        <div>
                          <p className="font-display text-sm font-extrabold">{agency.name}</p>
                          <p className="text-[11px] text-ink-soft">
                            {agency.city} · {agency.tagline}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Stars value={agency.rating} count={agency.reviewCount} />
                    </td>
                    <td className="px-4 py-4">
                      <MiniBar value={agency.punctuality} />
                    </td>
                    <td className="px-4 py-4">
                      <MiniBar value={agency.safety} tone />
                    </td>
                    <td className="px-4 py-4 text-xs font-bold text-ink-soft">{fcfa(agency.cautionFcfa)}</td>
                    <td className="px-5 py-4 text-right">
                      {agency.certified ? (
                        <Pill tone="green">🏅 Certifiée</Pill>
                      ) : (
                        <Pill tone="danger">{agency.speedAlerts} alertes vitesse</Pill>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="mt-8 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
            <div className="rounded-[26px] border border-ink/12 bg-forest p-6 text-paper">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold">
                <TrophyIcon className="h-4 w-4" /> Pour les agences
              </p>
              <h3 className="mt-3 font-display text-2xl font-extrabold leading-tight">
                Un tableau de bord complet : tickets vendus, recettes, taux de remplissage
              </h3>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-paper/75">
                Fini les carnets papier. Gestion visuelle des places en temps réel, anti-surréservation automatique,
                statistiques des trajets les plus demandés, console chauffeurs séparée, validation QR à l'embarquement
                et caution numérique qui garantit vos remboursements.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/agence"
                  className="inline-flex items-center gap-2 rounded-full bg-paper px-5 py-2.5 font-display text-sm font-extrabold text-forest transition hover:bg-gold hover:text-ink"
                >
                  Ouvrir la console agence <ChevronIcon className="h-4 w-4" />
                </Link>
                <Link
                  href="/connexion?mode=agency"
                  className="inline-flex items-center gap-2 rounded-full border border-paper/40 px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:border-gold hover:text-gold"
                >
                  Inscrire mon agence
                </Link>
              </div>
              <p className="mt-4 text-[11px] font-semibold text-paper/55">
                Démo : contact@general-express.cm · agence1234
              </p>
            </div>

            <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">
                <MealIcon className="h-4 w-4" /> Arrêts pipi & nutrition
              </p>
              <h3 className="mt-3 font-display text-xl font-extrabold leading-tight">
                Les restaurants savent déjà combien vous serez
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Chaque trajet affiche ses arrêts : heure estimée, durée, toilettes, restaurant, boutique, eau. Commandez
                votre repas avant le départ, il est prêt quand le bus se gare. La plateforme prend une commission de 15 %,
                le prix reste le même pour vous.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-ink-soft">
                {["Poulet DG + bissap — 3 500 FCFA", "Ndolé + plantain — 3 000 FCFA", "Brochette + pain — 1 500 FCFA"].map(
                  (meal) => (
                    <li key={meal} className="flex items-center gap-2">
                      <CheckIcon className="h-4 w-4 text-forest" />
                      {meal}
                    </li>
                  ),
                )}
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  AFRIREDIS + AVIS                                                 */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden border-y border-ink/10 bg-clay/40">
        <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-[.85fr_1.15fr] lg:items-start">
            <Reveal>
              <div className="rounded-[28px] border border-ink/12 bg-paper p-6">
                <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-forest">
                  <SparkIcon className="h-4 w-4" /> AfriRewards
                </p>
                <h3 className="mt-3 font-display text-2xl font-extrabold leading-tight">
                  Le 10<sup>e</sup> voyage est offert
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                  64 points par trajet validé, échangeables contre des réductions. L'abonnement « Voyageur fréquent »
                  (2 500 FCFA/mois) ajoute −10 % automatiques, l'accès prioritaire aux zones premium 24 h avant tout le
                  monde et le partage d'itinéraire permanent avec votre contact de confiance.
                </p>
                <div className="mt-5 rounded-2xl border border-dashed border-forest/35 bg-forest/6 p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-forest">Votre progression démo</p>
                  <div className="mt-3 flex items-center gap-1.5">
                    {Array.from({ length: 10 }).map((_, index) => (
                      <span
                        key={index}
                        className={cn(
                          "h-7 flex-1 rounded-md",
                          index < 7 ? "bg-forest" : "border border-ink/15 bg-paper",
                        )}
                      />
                    ))}
                  </div>
                  <p className="mt-2.5 text-xs font-semibold text-ink-soft">
                    7 voyages validés · 640 points · encore 3 trajets avant le billet offert
                  </p>
                </div>
              </div>
            </Reveal>

            <div>
              <Reveal>
                <SectionTitle
                  eyebrow="Avis vérifiés"
                  title={
                    <>
                      Ce que disent les voyageurs{" "}
                      <span className="text-orange">après le scan du QR</span>
                    </>
                  }
                />
              </Reveal>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {reviewRows.map((review, index) => (
                  <Reveal key={review.id} delay={index * 60}>
                    <figure className="h-full rounded-2xl border border-ink/10 bg-paper p-5 transition hover:-translate-y-1 hover:border-orange/40">
                      <Stars value={review.rating} />
                      <blockquote className="mt-3 text-sm leading-relaxed text-ink-soft">“{review.comment}”</blockquote>
                      <figcaption className="mt-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                        <span>{review.authorName}</span>
                        <span className="text-forest">{agencyNameById.get(review.agencyId) ?? "Agence partenaire"}</span>
                      </figcaption>
                    </figure>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  AFRIREDIS IA                                                     */}
      {/* ---------------------------------------------------------------- */}
      <section className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <Reveal>
              <SectionTitle
                eyebrow="AfriVoyage IA — conseillère, pas chatbot"
                title={
                  <>
                    « Je dois être à Yaoundé avant 9 h demain. »{" "}
                    <span className="text-forest">Et elle répond vraiment.</span>
                  </>
                }
                text="Elle comprend le langage naturel, cherche les trajets, compare prix, horaires, durée et services, puis vous accompagne jusqu'à la réservation. Elle retient vos préférences : siège, agence favorite, langue, contact de confiance."
              />
            </Reveal>
            <div className="mt-9 grid gap-4 sm:grid-cols-3">
              {[
                {
                  title: "V1 · au lancement",
                  items: ["Compréhension des questions", "Recherche de trajets", "Comparaison prix/horaires", "Réservation guidée", "Questions fréquentes"],
                  tone: "orange",
                },
                {
                  title: "V2",
                  items: ["Conseils intelligents (embouteillages)", "Mémoire des préférences", "Notifications retard & départ"],
                  tone: "green",
                },
                {
                  title: "V3",
                  items: ["Recommandation du meilleur trajet", "Assistant vocal", "Traduction FR/EN", "Assistance aux agences"],
                  tone: "sky",
                },
              ].map((column, index) => (
                <Reveal key={column.title} delay={index * 90}>
                  <div className="h-full rounded-2xl border border-ink/10 bg-paper p-5">
                    <p
                      className={cn(
                        "text-[11px] font-extrabold uppercase tracking-[0.16em]",
                        column.tone === "orange" ? "text-orange" : column.tone === "green" ? "text-forest" : "text-sky",
                      )}
                    >
                      {column.title}
                    </p>
                    <ul className="mt-3 space-y-2">
                      {column.items.map((item) => (
                        <li key={item} className="flex gap-2 text-[13px] leading-snug text-ink-soft">
                          <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
          <Reveal delay={120}>
            <AssistantPreview />
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  DESSIN RÉEL DU BUS + LOGOS DU RÉSEAU                             */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden border-y border-ink/10 bg-paper/70">
        <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-24">
          <Reveal>
            <SectionTitle
              eyebrow="Le dessin réel du bus"
              title={
                <>
                  Ce que vous réservez, <span className="text-forest">dessiné comme dans la vraie vie</span>
                </>
              }
              text="Girouette avec la destination, livrée aux couleurs de l'agence, plaque d'immatriculation, soutes à bagages, porte avant et plan de sièges en 3D : vous choisissez votre place sur un dessin fidèle au car qui arrivera en gare."
            />
          </Reveal>

          <Reveal delay={80}>
            <div className="mt-10 overflow-hidden rounded-[32px] border border-ink/12 bg-gradient-to-b from-clay/60 to-paper p-5 shadow-[0_40px_80px_-58px_rgba(20,32,26,.8)] sm:p-8">
              <BusSideView
                color={ranking[0]?.color ?? "#FF6E00"}
                plate="CE 4821 B"
                sign="DOUALA → YAOUNDÉ"
              />
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { title: "Girouette destination", text: "Le trajet affiché sur le bus correspond à celui de votre billet." },
                  { title: "Plaque & livrée d'agence", text: "Vérifiables avant le départ, reprises sur la fiche forces de l'ordre." },
                  { title: "Soutes 30 kg", text: "Volume annoncé, supplément au kilo affiché dès la réservation." },
                  { title: "Plan 3D cliquable", text: "Sièges inclinés en perspective, zones avant / milieu / arrière colorées." },
                ].map((item) => (
                  <div key={item.title} className="rounded-2xl border border-ink/10 bg-paper p-4">
                    <p className="font-display text-sm font-extrabold">{item.title}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{item.text}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-ink/10 pt-5">
                <div className="flex flex-wrap items-center gap-3">
                  {ranking.map((agency) => (
                    <Link key={agency.id} href={`/agences#${agency.slug}`} className="group flex items-center gap-2">
                      <AgencyLogo
                        slug={agency.slug}
                        color={agency.color}
                        initials={agency.initials}
                        className="h-11 w-11 transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-6"
                      />
                      <span className="hidden text-xs font-bold text-ink-soft group-hover:text-ink sm:block">
                        {agency.name.split(" ")[0]}
                      </span>
                    </Link>
                  ))}
                </div>
                <Link
                  href={sample ? `/trajet/${sample.id}` : "/recherche"}
                  className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-forest"
                >
                  Ouvrir le plan de sièges 3D <ChevronIcon className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  HÔTELS · RESTAURANTS · ÉVÉNEMENTS                                */}
      {/* ---------------------------------------------------------------- */}
      <section className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-24">
        <Reveal>
          <SectionTitle
            eyebrow="Tout l'écosystème du voyage"
            title={
              <>
                Hôtel, repas et événement :{" "}
                <span className="text-orange">payés dans la même application</span>
              </>
            }
            text="Le voyage ne s'arrête pas à la descente du bus. Nos partenaires hôtels et restaurants se réservent et s'encaissent avec le même tunnel Mobile Money, le même reçu SMS et la même commission annoncée à l'avance."
          />
        </Reveal>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          <Reveal>
            <Link href="/hotels" className="card-lift group block h-full overflow-hidden rounded-[28px] border border-ink/12 bg-paper">
              <div className="relative h-44 overflow-hidden">
                <img
                  src={hotels[0]?.image ?? MEDIA.heroBus}
                  alt="Hôtel partenaire AfriVoyage"
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-[1.5s] group-hover:scale-110"
                />
                <span className="absolute left-4 top-4 rounded-full bg-paper/92 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide">
                  {volumes.hotels} hôtels
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-display text-lg font-extrabold">Hôtels à destination</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  Publicité géolocalisée à l'arrivée en ville, réservation payée dans l'app, versement Mobile Money sous
                  48 h.
                </p>
                <ul className="mt-3 space-y-1.5 text-xs font-semibold text-ink-soft">
                  {hotels.map((hotel) => (
                    <li key={hotel.id} className="flex items-center justify-between gap-3">
                      <span className="truncate">{hotel.name}</span>
                      <span className="shrink-0 text-forest">{fcfa(hotel.priceFromFcfa)}/nuit</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Link>
          </Reveal>

          <Reveal delay={80}>
            <Link href="/restaurants" className="card-lift group block h-full overflow-hidden rounded-[28px] border border-ink/12 bg-paper">
              <div className="relative h-44 overflow-hidden">
                <img
                  src={restaurants[0]?.image ?? MEDIA.driverHighway}
                  alt="Restaurant partenaire d'un arrêt nutrition"
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-[1.5s] group-hover:scale-110"
                />
                <span className="absolute left-4 top-4 rounded-full bg-paper/92 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide">
                  {volumes.restaurants} restaurants
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-display text-lg font-extrabold">Restaurants des arrêts</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  Le restaurant connaît l'heure d'arrivée du bus et le nombre de couverts : votre repas est prêt, l'arrêt
                  reste court.
                </p>
                <ul className="mt-3 space-y-1.5 text-xs font-semibold text-ink-soft">
                  {restaurants.map((restaurant) => (
                    <li key={restaurant.id} className="flex items-center justify-between gap-3">
                      <span className="truncate">{restaurant.name}</span>
                      <span className="shrink-0 text-ember">{fcfa(restaurant.priceFromFcfa)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Link>
          </Reveal>

          <Reveal delay={160}>
            <Link href="/evenements" className="card-lift group block h-full overflow-hidden rounded-[28px] border border-ink/12 bg-paper">
              <div className="relative h-44 overflow-hidden">
                <img
                  src={nextEvents[0]?.event.image ?? MEDIA.ruralBus}
                  alt="Événement partenaire AfriVoyage"
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-[1.5s] group-hover:scale-110"
                />
                <span className="absolute left-4 top-4 rounded-full bg-paper/92 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide">
                  {volumes.events} événements
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-display text-lg font-extrabold">Événements & billetterie</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  Départs spéciaux en musique, dîners au bord de l'eau, week-ends plage avec navette, formations à la
                  conduite défensive.
                </p>
                <ul className="mt-3 space-y-1.5 text-xs font-semibold text-ink-soft">
                  {nextEvents.map((row) => (
                    <li key={row.event.id} className="flex items-center justify-between gap-3">
                      <span className="truncate">{row.event.title}</span>
                      <span className="shrink-0 text-forest">
                        {row.event.priceFcfa === 0 ? "Gratuit" : fcfa(row.event.priceFcfa)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  FAQ                                                              */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-t border-ink/10 bg-paper/70">
        <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-24">
          <Reveal>
            <SectionTitle
              eyebrow="Questions fréquentes"
              title={
                <>
                  Tout ce qu'on nous demande{" "}
                  <span className="text-orange">avant le premier voyage</span>
                </>
              }
            />
          </Reveal>
          <div className="mt-10 grid gap-4 lg:grid-cols-2">
            {[
              {
                q: "Comment suis-je sûr que mon billet est valide ?",
                a: "Chaque billet porte un QR unique généré après paiement confirmé, stocké en base avec son statut. Au scan à l'embarquement, l'agence voit la photo prise à la réservation : le billet ne peut pas être utilisé par quelqu'un d'autre, ni validé deux fois.",
              },
              {
                q: "Et si je n'ai pas internet au moment du paiement ?",
                a: "Le paiement Mobile Money se valide par USSD/OTP côté opérateur. Le reçu part par SMS : vous avez une preuve même hors connexion, et le billet est synchronisé dès que votre téléphone retrouve le réseau.",
              },
              {
                q: "Que se passe-t-il si le bus est complet ?",
                a: "Vous entrez dans la file d'attente virtuelle du trajet, ou dans la liste d'attente d'une zone précise. Dès qu'une annulation libère une place, vous recevez un SMS avec 30 minutes pour confirmer.",
              },
              {
                q: "Puis-je annuler et être remboursé ?",
                a: "Oui : 100 % jusqu'à 24 h avant le départ, 70 % entre 24 h et 3 h, report gratuit une fois à moins de 3 h. La caution numérique déposée par chaque agence garantit le remboursement sur votre Mobile Money sous 48 h.",
              },
              {
                q: "Comment fonctionne le bouton SOS ?",
                a: "Un bouton discret, accessible pendant le voyage, envoie votre position GPS aux secours et à votre contact de confiance. Un « arrêt urgent » signale un besoin au chauffeur sans alerter tout le bus. Si le bus reste immobile plus de 15 minutes en pleine route, l'alerte accident part toute seule.",
              },
              {
                q: "Pourquoi une agence devrait-elle rejoindre AfriVoyage ?",
                a: "Pour vendre plus et se faire payer sans risque : visibilité dans les recherches (boost payant possible), remplissage optimisé grâce aux statistiques de demande, fusion de départs peu remplis avec une autre agence (recette partagée), et un badge certifié qui attire les voyageurs prudents.",
              },
            ].map((item, index) => (
              <Reveal key={item.q} delay={index * 60}>
                <details className="group h-full rounded-2xl border border-ink/10 bg-paper p-5 open:border-orange/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-sm font-extrabold">
                    {item.q}
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/12 text-orange transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">{item.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  CTA FINAL                                                        */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden bg-moss py-20 text-sand">
        <img loading="lazy" decoding="async"
          src={MEDIA.ruralBus}
          alt="Bus sur une route de campagne"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          style={{ animation: "var(--animate-kenburns)" }}
        />
        <div className="relative mx-auto max-w-[1240px] px-4 text-center sm:px-6">
          <Reveal>
            <h2 className="mx-auto max-w-3xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-paper sm:text-5xl">
              Un projet qui peut vraiment <span className="shimmer-text">changer le Cameroun</span>
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-sand/75">
              Réservez votre prochain trajet en moins de deux minutes, payez en Mobile Money, recevez votre QR par SMS.
              Les agences, elles, gagnent un outil moderne pour vendre, remplir et sécuriser leurs départs.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/recherche"
                className="inline-flex items-center gap-2 rounded-full bg-orange px-7 py-3.5 font-display text-sm font-extrabold text-paper shadow-[0_20px_40px_-20px_rgba(255,110,0,1)] transition hover:bg-ember"
              >
                <BusIcon className="h-5 w-5" /> Chercher un trajet
              </Link>
              <Link
                href="/assistant"
                className="inline-flex items-center gap-2 rounded-full border border-sand/30 px-7 py-3.5 font-display text-sm font-extrabold text-paper transition hover:border-gold hover:text-gold"
              >
                <SparkIcon className="h-5 w-5" /> Demander à AfriVoyage IA
              </Link>
              <InstallButton className="border border-gold/50 bg-transparent text-gold hover:bg-gold hover:text-ink" />
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-sand/45">
              Compte démo voyageur : parvel@afrivoyage.cm · demo1234
            </p>
            <p className="mt-2 text-xs text-sand/45">
              Application installable (PWA) :{" "}
              <Link href="/installer" className="font-bold text-gold underline underline-offset-4">
                lien de téléchargement et mode d'emploi
              </Link>
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}

function MiniBar({ value, tone = false }: { value: number; tone?: boolean }) {
  const color = tone ? scoreColor(value) : value >= 85 ? "#116530" : value >= 70 ? "#F2A93B" : "#D9432F";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
      <span className="font-display text-xs font-extrabold" style={{ color }}>
        {value}%
      </span>
    </div>
  );
}

function BusSeatPreview({ zones }: { zones: Record<string, { free: number; total: number; closed: boolean }> }) {
  const rows = 9;
  const cols = 4;
  return (
    <div className="rounded-3xl border border-ink/12 bg-sand/70 p-4">
      <div className="mx-auto flex w-6 justify-center">
        <span className="h-5 w-16 rounded-t-full border border-b-0 border-ink/15 bg-paper" />
      </div>
      <div className="rounded-b-3xl rounded-t-xl border border-ink/15 bg-paper p-3">
        <div className="mb-3 flex items-center justify-between border-b border-dashed border-ink/12 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Chauffeur</span>
          <span className="grid h-6 w-6 place-items-center rounded-md bg-ink/80">
            <BusIcon className="h-3.5 w-3.5 text-paper" />
          </span>
        </div>
        <div className="space-y-1.5">
          {Array.from({ length: rows }).map((_, rowIndex) => {
            const zone = rowIndex < 3 ? "avant" : rowIndex >= 7 ? "arriere" : "milieu";
            const zoneData = zones[zone];
            return (
              <div key={rowIndex} className="flex items-center gap-1.5">
                {Array.from({ length: cols }).map((__, colIndex) => {
                  const aisle = colIndex === 2;
                  const taken = zoneData ? zoneData.free < zoneData.total * 0.5 : rowIndex % 2 === colIndex % 2;
                  return (
                    <span key={colIndex} className="contents">
                      {aisle && <span className="w-3" />}
                      <span
                        className={cn(
                          "seat h-6 w-6 rounded-md border text-[8px] font-bold",
                          taken
                            ? "border-danger/40 bg-danger/60 text-paper/80"
                            : zone === "avant"
                              ? "border-gold/50 bg-gold/25 text-[#8a5c11]"
                              : "border-forest/40 bg-forest/18 text-forest",
                        )}
                      />
                    </span>
                  );
                })}
                <span className="ml-2 w-14 text-[9px] font-bold uppercase tracking-wide text-ink-soft">{zone}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
