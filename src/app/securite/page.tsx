import Link from "next/link";
import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { agencies, safetyEvents } from "@/db/schema";
import { Reveal } from "@/components/Reveal";
import { Pill, SafetyDial, SectionTitle, StopTimeline } from "@/components/Shared";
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
  PinIcon,
  QrIcon,
  RouteIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/Icons";
import { agencyRanking, getTrip, policeManifest, popularCorridors, platformStats, searchTrips } from "@/lib/data";
import { cn, durationLabel, fcfa, fmtDayShort, fmtTime, scoreColor, scoreVerdict } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sécurité & confiance — AfriVoyage",
  description:
    "Notation prédictive des risques par trajet, détection de fatigue, alertes vitesse, bouton SOS, alerte accident automatique et fiche numérique forces de l'ordre.",
};

const ALERT_LABEL: Record<string, string> = {
  overspeed: "Dépassement de vitesse",
  hardBrake: "Freinage brusque",
  fatigue: "Somnolence détectée",
  deviation: "Déviation d'itinéraire",
  immobilisation: "Immobilisation prolongée",
};

export default async function SafetyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const plate = Array.isArray(sp.plate) ? sp.plate[0] : sp.plate;

  const [stats, corridors, ranking, allTrips] = await Promise.all([
    platformStats(),
    popularCorridors(),
    agencyRanking(),
    searchTrips({ sort: "securite" }),
  ]);
  const sample = allTrips.find((trip) => trip.stops.length >= 2) ?? allTrips[0];
  const detail = sample ? await getTrip(sample.id) : null;

  const alertRows = await db
    .select({ event: safetyEvents, agencyName: agencies.name, agencyColor: agencies.color })
    .from(safetyEvents)
    .innerJoin(agencies, eq(safetyEvents.agencyId, agencies.id))
    .orderBy(desc(safetyEvents.at))
    .limit(12);

  const manifest = plate ? await policeManifest(plate) : null;
  const samplePlate = detail?.vehicle.plate ?? "CE 1234 A";

  return (
    <>
      {/* --------------------------- HERO --------------------------- */}
      <section className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-forest to-moss text-sand lg:rounded-none">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(85% 70% at 15% 0%, rgba(255,110,0,.32) 0%, transparent 58%), radial-gradient(70% 70% at 90% 20%, rgba(17,101,48,.6) 0%, transparent 60%)",
          }}
        />
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.14]" />
        <div className="relative mx-auto max-w-[1240px] px-4 py-9 sm:px-6 lg:py-16">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-orange">
            <ShieldIcon className="h-4 w-4" /> La pièce maîtresse du projet
          </p>
          <h1 className="mt-4 max-w-4xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-paper sm:text-5xl">
            La notation prédictive des risques, <span className="shimmer-text">trajet par trajet</span>
          </h1>
          <p className="mt-6 max-w-3xl text-base leading-relaxed text-sand/70">
            L'application collecte silencieusement la vitesse moyenne, les freinages brusques, les déviations d'itinéraire
            et les heures de conduite sans pause. Elle génère un score de sécurité visible par le voyageur avant de
            réserver. Les agences dangereuses se voient. Les sérieuses sont récompensées. Le régulateur dispose enfin de
            données pour tout le secteur du transport.
          </p>

          <dl className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { value: `${stats.avgSafety}/100`, label: "Score moyen du réseau", icon: ShieldIcon },
              { value: String(stats.alerts), label: "Alertes de conduite enregistrées", icon: AlertIcon },
              { value: String(stats.trips), label: "Trajets sous télémétrie", icon: BusIcon },
              { value: String(stats.tickets), label: "Passagers tracés (fiche bus)", icon: UsersIcon },
            ].map((item) => (
              <div key={item.label} className="rounded-[22px] border border-sand/14 bg-sand/6 p-5 backdrop-blur">
                <item.icon className="h-5 w-5 text-orange" />
                <dd className="mt-3 font-display text-3xl font-extrabold leading-none text-paper">{item.value}</dd>
                <dt className="mt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-sand/55">{item.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* --------------------------- CALCUL DU SCORE ------------------ */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-24">
        <Reveal>
          <SectionTitle
            eyebrow="Transparence algorithmique"
            title={
              <>
                Comment le score <span className="text-orange">est calculé</span>
              </>
            }
            text="Quatre signaux collectés pendant le trajet, pondérés, puis lissés sur les 30 derniers trajets du même bus et du même chauffeur. Le score affiché est celui du trajet que vous réservez, pas une moyenne marketing."
          />
        </Reveal>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.05fr_.95fr] lg:items-start">
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { weight: "35 %", icon: GaugeIcon, title: "Vitesse & zones dangereuses", text: "Dépassements de la limite adaptée par zone : descente de Mbanga, virages de Bangangté, traversées de marché, abords d'école." },
              { weight: "25 %", icon: AlertIcon, title: "Freinages brusques", text: "Nombre de décélérations fortes par trajet. Un chiffre élevé traduit une conduite nerveuse ou un bus mal entretenu." },
              { weight: "25 %", icon: CameraIcon, title: "Fatigue du chauffeur", text: "Caméra frontale : micro-sommeils et bâillements détectés, heures de conduite sans pause, alarme cabine automatique." },
              { weight: "15 %", icon: RouteIcon, title: "Déviations d'itinéraire", text: "Sorties non prévues du tracé déclaré, arrêts non planifiés, immobilisation prolongée en pleine route." },
            ].map((item, index) => (
              <Reveal key={item.title} delay={index * 80}>
                <div className="h-full rounded-[24px] border border-ink/12 bg-paper p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange/12 text-ember">
                      <item.icon className="h-5 w-5" />
                    </span>
                    <span className="font-display text-2xl font-extrabold text-clay">{item.weight}</span>
                  </div>
                  <p className="mt-3 font-display text-sm font-extrabold">{item.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={120}>
            <div className="rounded-[28px] border border-ink/12 bg-paper p-6">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">Exemple réel</p>
              {detail && (
                <>
                  <h3 className="mt-2 font-display text-xl font-extrabold leading-snug">
                    {detail.origin} → {detail.destination} · {detail.agency.name}
                  </h3>
                  <p className="mt-1.5 text-sm text-ink-soft">
                    {fmtDayShort(detail.departAt)} {fmtTime(detail.departAt)} · {durationLabel(detail.departAt, detail.arriveAt)} ·{" "}
                    {detail.vehicle.label} · {detail.vehicle.plate}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-6">
                    <SafetyDial score={detail.safetyScore} size={124} caption={`${detail.vehicle.driverName} · ${detail.vehicle.driverTrips} trajets · ${detail.vehicle.fatigueAlerts} alerte(s) fatigue`} />
                  </div>
                  {detail.telemetry && (
                    <dl className="mt-5 grid gap-2 sm:grid-cols-2">
                      {[
                        { label: "Vitesse moyenne", value: `${detail.telemetry.avgSpeed} km/h` },
                        { label: "Freinages brusques", value: String(detail.telemetry.hardBrakes) },
                        { label: "Alertes vitesse", value: String(detail.telemetry.overspeed) },
                        { label: "Déviations", value: String(detail.telemetry.deviations) },
                        { label: "Heures sans pause", value: `${detail.telemetry.hoursNoBreak} h` },
                        { label: "Verdict", value: scoreVerdict(detail.safetyScore) },
                      ].map((item) => (
                        <div key={item.label} className="rounded-xl border border-ink/10 bg-sand/50 px-3 py-2">
                          <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{item.label}</dt>
                          <dd className="mt-0.5 font-display text-sm font-extrabold">{item.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <Link
                    href={`/trajet/${detail.id}`}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
                  >
                    Réserver ce trajet <ChevronIcon className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* --------------------------- RISQUE PAR CORRIDOR -------------- */}
      <section className="border-y border-ink/10 bg-clay/40">
        <div className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
          <Reveal>
            <SectionTitle
              eyebrow="Cartographie du risque"
              title={
                <>
                  Score moyen <span className="text-forest">par corridor</span>
                </>
              }
              text="Un corridor peut être sûr avec une agence et risqué avec une autre : le score affiché est toujours celui du trajet précis, avec l'agence et le chauffeur identifiés."
            />
          </Reveal>
          <Reveal delay={80}>
            <div className="thin-scroll mt-8 overflow-x-auto rounded-[26px] border border-ink/12 bg-paper">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-ink/10 bg-sand/60 text-[10px] uppercase tracking-[0.14em] text-ink-soft">
                  <tr>
                    <th className="px-6 py-3.5 font-extrabold">Corridor</th>
                    <th className="px-4 py-3.5 font-extrabold">Départs / 6 jours</th>
                    <th className="px-4 py-3.5 font-extrabold">Prix le plus bas</th>
                    <th className="px-6 py-3.5 text-right font-extrabold">Score sécurité moyen</th>
                  </tr>
                </thead>
                <tbody>
                  {corridors.map((corridor) => (
                    <tr key={`${corridor.origin}-${corridor.destination}`} className="border-b border-ink/6 last:border-0 transition hover:bg-sand/60">
                      <td className="px-6 py-4 font-display font-extrabold">
                        {corridor.origin} <span className="text-orange">→</span> {corridor.destination}
                      </td>
                      <td className="px-4 py-4 text-ink-soft">{corridor.departures}</td>
                      <td className="px-4 py-4 font-semibold">{fcfa(corridor.price)}</td>
                      <td className="px-6 py-4 text-right">
                        <span className="rounded-full px-3 py-1 font-display text-xs font-extrabold text-paper" style={{ backgroundColor: scoreColor(corridor.safety) }}>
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
      </section>

      {/* --------------------------- ALERTES EN DIRECT ---------------- */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
        <Reveal>
          <SectionTitle
            eyebrow="Télémétrie embarquée"
            title={
              <>
                Alertes de conduite, <span className="text-danger">en direct</span>
              </>
            }
            text="Chaque alerte est envoyée immédiatement à l'agence (tableau de bord chauffeurs) et alimente le score du trajet et du chauffeur. Au-delà de 8 alertes vitesse non traitées dans le mois, le badge « Agence certifiée » est retiré automatiquement."
          />
        </Reveal>
        <ul className="mt-8 space-y-3">
          {alertRows.map((row, index) => (
            <Reveal key={row.event.id} delay={Math.min(index * 45, 260)} as="li">
              <div className="flex flex-wrap items-center gap-4 rounded-[22px] border border-ink/12 bg-paper p-4">
                <span
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-paper"
                  style={{ backgroundColor: row.agencyColor }}
                >
                  <GaugeIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-extrabold">
                    {ALERT_LABEL[row.event.type] ?? row.event.type}
                    {row.event.speedKmh ? ` · ${row.event.speedKmh} km/h` : ""}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                    <span className="inline-flex items-center gap-1">
                      <PinIcon className="h-3.5 w-3.5" /> {row.event.location ?? "position non renseignée"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BusIcon className="h-3.5 w-3.5" /> {row.event.vehiclePlate}
                    </span>
                    <span>{new Date(row.event.at).toLocaleString("fr-FR")}</span>
                    <span className="font-semibold">{row.agencyName}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={row.event.severity === "critique" ? "danger" : row.event.severity === "élevée" ? "gold" : "neutral"}>
                    {row.event.severity}
                  </Pill>
                  {row.event.resolved ? <Pill tone="green">traitée</Pill> : <Pill tone="orange">ouverte</Pill>}
                </div>
              </div>
            </Reveal>
          ))}
        </ul>
      </section>

      {/* --------------------------- SOS & ARRÊT URGENT --------------- */}
      <section id="sos" className="relative overflow-hidden bg-moss py-16 text-sand lg:py-24">
        <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">
                <BellIcon className="h-4 w-4" /> Pendant le voyage
              </p>
              <h2 className="mt-4 font-display text-3xl font-extrabold leading-[1.06] tracking-tight text-paper sm:text-5xl">
                Un bouton SOS discret, une alerte accident automatique
              </h2>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-sand/75">
                Le SOS envoie votre position GPS aux secours et à votre famille, sans annonce dans le bus. Le bouton
                « arrêt urgent » signale un besoin au chauffeur sans déranger les autres passagers. Et si le bus ne bouge
                plus pendant plus de 15 minutes en pleine route, l'alerte part toute seule.
              </p>
              <ul className="mt-7 grid gap-3 sm:grid-cols-2">
                {[
                  { title: "Secours 118", text: "Position GPS, plaque, chauffeur et itinéraire transmis." },
                  { title: "Brigade routière", text: "Fiche numérique complète du bus accessible instantanément." },
                  { title: "Contact de confiance", text: "SMS immédiat avec le lien de suivi et la dernière position." },
                  { title: "Agence", text: "Alerte temps réel sur le tableau de bord chauffeurs." },
                ].map((item) => (
                  <li key={item.title} className="rounded-2xl border border-sand/14 bg-ink/30 p-4">
                    <p className="flex items-center gap-2 font-display text-sm font-extrabold text-paper">
                      <CheckIcon className="h-4 w-4 text-orange" /> {item.title}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-sand/65">{item.text}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/mes-voyages"
                  className="inline-flex items-center gap-2 rounded-full bg-orange px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
                >
                  Tester depuis un voyage actif <ChevronIcon className="h-4 w-4" />
                </Link>
                <Link
                  href="/profil"
                  className="inline-flex items-center gap-2 rounded-full border border-sand/30 px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:border-gold hover:text-gold"
                >
                  Enregistrer mon contact de confiance
                </Link>
              </div>
            </div>

            <div className="rounded-[30px] border border-sand/16 bg-ink/45 p-6 backdrop-blur">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sand/50">Simulation d'alerte</p>
              <div className="mt-4 space-y-3 font-mono text-[11px] leading-relaxed">
                {[
                  { time: "T+0s", text: "Bus immobilisé PK 118 Douala–Yaoundé", tone: "text-sand/70" },
                  { time: "T+15min", text: "Seuil d'immobilisation dépassé → alerte accident", tone: "text-gold" },
                  { time: "T+15min04", text: "SMS secours 118 : position 4.3218 N, 9.8845 E", tone: "text-orange" },
                  { time: "T+15min06", text: "SMS brigade routière : CE 4821 B · chauffeur Samuel Ndongo", tone: "text-orange" },
                  { time: "T+15min09", text: "SMS familles : 38 passagers, dernière position connue", tone: "text-orange" },
                  { time: "T+18min", text: "Agence : incident ouvert, chauffeur joint par téléphone", tone: "text-forest" },
                ].map((line) => (
                  <p key={line.time} className="flex gap-3">
                    <span className="w-20 shrink-0 text-sand/40">{line.time}</span>
                    <span className={line.tone}>{line.text}</span>
                  </p>
                ))}
              </div>
              <p className="mt-5 rounded-2xl border border-sand/14 bg-sand/6 p-3 text-xs leading-relaxed text-sand/60">
                Les 38 passagers du bus sont identifiés grâce aux billets nominatifs : aucune liste à reconstituer à la
                main, les familles sont prévenues nommément.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------- ARRÊTS & REPAS ------------------- */}
      <section id="arrets" className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[.95fr_1.05fr] lg:items-start">
          <Reveal>
            <div>
              <SectionTitle
                eyebrow="Arrêts pipi & nutrition"
                title={
                  <>
                    Les restaurants savent déjà{" "}
                    <span className="text-orange">combien vous serez</span>
                  </>
                }
                text="Chaque trajet affiche les arrêts prévus avec heure estimée, durée et ce qui est disponible : toilettes, restaurant, boutique, eau. Les partenaires le long des routes reçoivent à l'avance le nombre de passagers et l'heure d'arrivée — ils préparent en conséquence, l'arrêt reste court."
              />
              <ul className="mt-7 space-y-3">
                {[
                  { icon: MealIcon, title: "Commande avant le départ", text: "Votre repas est prêt quand le bus se gare. Commission plateforme de 15 %, prix identique pour vous." },
                  { icon: QrIcon, title: "Bordereau QR par commande", text: "Le restaurant scanne le bordereau : aucun malentendu sur qui a commandé quoi." },
                  { icon: UsersIcon, title: "Comptage automatique", text: "Le partenaire connaît le nombre exact de passagers et de commandes, il ajuste ses quantités." },
                ].map((item) => (
                  <li key={item.title} className="flex gap-4 rounded-2xl border border-ink/12 bg-paper p-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/10 text-forest">
                      <item.icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-extrabold">{item.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div className="rounded-[28px] border border-ink/12 bg-paper p-6">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
                Arrêts du trajet {detail?.origin} → {detail?.destination}
              </p>
              <div className="mt-5">
                <StopTimeline stops={detail?.stops ?? []} />
              </div>
              {detail && (
                <p className="mt-6 rounded-2xl bg-sand/60 p-4 text-xs leading-relaxed text-ink-soft">
                  Départ {fmtTime(detail.departAt)} · arrivée {fmtTime(detail.arriveAt)} · {durationLabel(detail.departAt, detail.arriveAt)} ·{" "}
                  {detail.distanceKm} km. Les heures d'arrêt sont estimées à partir des conditions réelles de circulation
                  observées sur ce corridor.
                </p>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* --------------------------- FICHE FORCES DE L'ORDRE ---------- */}
      <section id="fiche" className="border-y border-ink/10 bg-paper/70">
        <div className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
          <Reveal>
            <SectionTitle
              eyebrow="Partenariat forces de l'ordre"
              title={
                <>
                  La fiche numérique d'un bus,{" "}
                  <span className="text-forest">en une seconde</span>
                </>
              }
              text="En cas d'accident ou de disparition, la plaque suffit : bus, chauffeur, agence, itinéraire, liste complète des passagers avec leurs sièges et leurs numéros, plus l'historique des alertes de conduite."
            />
          </Reveal>

          <form method="get" action="/securite" className="mt-8 flex flex-wrap items-end gap-3">
            <label className="min-w-[260px] flex-1">
              <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                Plaque d'immatriculation
              </span>
              <input
                name="plate"
                defaultValue={plate ?? ""}
                placeholder={samplePlate}
                className="h-12 w-full rounded-xl border border-ink/12 bg-paper px-4 font-mono text-sm font-bold outline-none transition focus:border-orange"
              />
            </label>
            <button
              type="submit"
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-6 font-display text-sm font-extrabold text-paper transition hover:bg-forest"
            >
              <LockIcon className="h-4 w-4" /> Ouvrir la fiche
            </button>
            <span className="text-xs font-semibold text-ink-soft">
              Exemple : <span className="font-mono font-bold text-ink">{samplePlate}</span>
            </span>
          </form>

          {plate && !manifest && (
            <p className="mt-6 rounded-2xl border border-danger/30 bg-danger/8 p-4 text-sm font-semibold text-danger">
              Aucun bus enregistré sous la plaque « {plate} ». Vérifiez la saisie (format CE 1234 A).
            </p>
          )}

          {manifest && (
            <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
              <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
                <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-danger">
                  <AlertIcon className="h-4 w-4" /> Fiche confidentielle · accès journalisé
                </p>
                <h3 className="mt-3 font-display text-xl font-extrabold">{manifest.vehicle.label}</h3>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "Plaque", value: manifest.vehicle.plate },
                    { label: "Capacité", value: `${manifest.vehicle.capacity} places` },
                    { label: "Chauffeur", value: manifest.vehicle.driverName ?? "—" },
                    { label: "Expérience", value: `${manifest.vehicle.driverTrips} trajets depuis ${manifest.vehicle.driverSince}` },
                    { label: "Note chauffeur", value: `${manifest.vehicle.driverRating}/5` },
                    { label: "Alertes fatigue", value: String(manifest.vehicle.fatigueAlerts) },
                    { label: "Agence", value: manifest.agency.name },
                    { label: "Caution agence", value: fcfa(manifest.agency.cautionFcfa) },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-ink/10 bg-sand/50 px-3 py-2">
                      <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{item.label}</dt>
                      <dd className="mt-0.5 font-display text-sm font-extrabold">{item.value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Alertes récentes</p>
                  <ul className="mt-2 space-y-1.5">
                    {manifest.alerts.map((alert) => (
                      <li key={alert.id} className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-semibold">{ALERT_LABEL[alert.type] ?? alert.type}</span>
                        <span className="text-ink-soft">
                          {alert.location} · {new Date(alert.at).toLocaleDateString("fr-FR")}
                        </span>
                      </li>
                    ))}
                    {manifest.alerts.length === 0 && <li className="text-xs text-ink-soft">Aucune alerte enregistrée.</li>}
                  </ul>
                </div>
              </div>

              <div className="space-y-4">
                {manifest.manifests.map((entry) => (
                  <div key={entry.trip.id} className="rounded-[26px] border border-ink/12 bg-paper p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-display text-lg font-extrabold">
                        {entry.origin} → {entry.destination}
                      </h4>
                      <p className="text-xs font-bold text-ink-soft">
                        {fmtDayShort(entry.trip.departAt)} {fmtTime(entry.trip.departAt)} · {entry.pax.length} réservation(s)
                        confirmée(s)
                      </p>
                    </div>
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                      {entry.pax.map((pax) => (
                        <li key={`${pax.name}-${pax.seats.join("")}`} className="rounded-xl border border-ink/10 bg-sand/50 px-3 py-2">
                          <p className="text-sm font-bold">{pax.name}</p>
                          <p className="mt-0.5 text-[11px] text-ink-soft">
                            siège {pax.seats.join(", ")} · {pax.phone ?? "numéro non renseigné"}
                          </p>
                        </li>
                      ))}
                      {entry.pax.length === 0 && <li className="text-sm text-ink-soft">Aucun passager confirmé sur ce départ.</li>}
                    </ul>
                  </div>
                ))}
                {manifest.manifests.length === 0 && (
                  <p className="rounded-[26px] border border-dashed border-ink/20 bg-paper p-6 text-sm text-ink-soft">
                    Aucun départ programmé pour ce bus dans les prochains jours.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* --------------------------- CE QUE PERSONNE N'A FAIT --------- */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-24">
        <Reveal>
          <SectionTitle
            eyebrow="Ce que personne n'a encore fait"
            title={
              <>
                Quatre innovations <span className="text-orange">de réseau</span>
              </>
            }
            text="Au-delà de la réservation : ces mécanismes n'existent sur aucune plateforme de transport camerounaise aujourd'hui."
          />
        </Reveal>
        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {[
            {
              icon: UsersIcon,
              title: "Co-voiturage inter-agences",
              text: "Deux agences avec peu de passagers sur le même corridor fusionnent dans un seul bus et partagent la recette (50/50 par défaut). Moins de départs annulés, moins de bus à moitié vides, meilleur remplissage pour tout le monde.",
              cta: { href: "/recherche", label: "Voir les départs fusionnés" },
            },
            {
              icon: ShieldIcon,
              title: "Assurance voyage intégrée",
              text: "Quelques centaines de FCFA par ticket : accident, vol de bagage, annulation médicale. Activée en un geste avant le paiement, la couverture est rattachée au billet nominatif.",
              cta: { href: "/recherche", label: "Réserver avec assurance" },
            },
            {
              icon: RouteIcon,
              title: "Voyage groupé familles & scolaires",
              text: "Tarif réduit automatique dès 3 passagers, places côte à côte garanties dans la même zone, un seul paiement pour tout le groupe et un seul récapitulatif.",
              cta: { href: "/recherche", label: "Organiser un voyage groupé" },
            },
            {
              icon: PinIcon,
              title: "Publicité géolocalisée à destination",
              text: "Hôtels, restaurants et attractions de la ville d'arrivée proposés au bon moment — pendant le trajet, pas avant. Une source de revenus qui n'augmente pas le prix du billet.",
              cta: { href: "/assistant", label: "Demander à l'IA" },
            },
          ].map((item, index) => (
            <Reveal key={item.title} delay={index * 80}>
              <div className="group h-full rounded-[26px] border border-ink/12 bg-paper p-6 transition hover:-translate-y-1 hover:border-orange/40">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest/10 text-forest transition group-hover:bg-orange group-hover:text-paper">
                  <item.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-lg font-extrabold leading-snug">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                <Link href={item.cta.href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold text-forest transition hover:text-orange">
                  {item.cta.label} <ChevronIcon className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* --------------------------- CLASSEMENT SÉCURITÉ -------------- */}
      <section className="border-t border-ink/10 bg-clay/40">
        <div className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
          <Reveal>
            <SectionTitle
              eyebrow="Effet de levier"
              title={
                <>
                  Les bonnes agences récompensées,{" "}
                  <span className="text-danger">les dangereuses exposées</span>
                </>
              }
            />
          </Reveal>
          <div className="mt-8 grid gap-4">
            {ranking.map((agency, index) => (
              <Reveal key={agency.id} delay={Math.min(index * 60, 240)}>
                <div
                  className={cn(
                    "flex flex-wrap items-center gap-5 rounded-[24px] border bg-paper p-5",
                    agency.certified ? "border-forest/30" : "border-danger/25",
                  )}
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl font-display text-sm font-extrabold text-paper" style={{ backgroundColor: agency.color }}>
                    {agency.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-base font-extrabold">{agency.name}</p>
                    <p className="mt-1 text-xs text-ink-soft">
                      {agency.speedAlerts} alerte(s) vitesse ce mois-ci · seuil de retrait du badge : 8 ·{" "}
                      {agency.certified ? "badge conservé" : "badge retiré"}
                    </p>
                  </div>
                  <div className="flex items-center gap-5">
                    <div className="text-right">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Sécurité</p>
                      <p className="font-display text-xl font-extrabold" style={{ color: scoreColor(agency.safety) }}>
                        {agency.safety}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Ponctualité</p>
                      <p className="font-display text-xl font-extrabold">{agency.punctuality}%</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          <p className="mt-8 rounded-[24px] border border-ink/12 bg-paper p-5 text-sm leading-relaxed text-ink-soft">
            Ces données agrégées, anonymisées et horodatées constituent une base objective pour la régulation du secteur :
            corridors à risque, tranches horaires dangereuses, chauffeurs à accompagner, agences à contrôler en priorité.
          </p>
        </div>
      </section>
    </>
  );
}
