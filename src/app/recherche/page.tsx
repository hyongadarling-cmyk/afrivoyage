import Link from "next/link";
import type { Metadata } from "next";
import { FiltersBar, type FilterState } from "@/components/FiltersBar";
import { SearchPanel } from "@/components/SearchPanel";
import { Reveal } from "@/components/Reveal";
import { Pill, SectionTitle, TripCard } from "@/components/Shared";
import { AlertIcon, ChevronIcon, ClockIcon, PinIcon, ShieldIcon, SparkIcon, TrophyIcon } from "@/components/Icons";
import { agencyCoverage, agencyRanking, listCities, searchTrips } from "@/lib/data";
import { durationLabel, fcfa, fmtTime, relativeDay, scoreColor, toInputDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recherche de trajets — AfriVoyage",
  description: "Comparez les départs de bus interurbains au Cameroun : prix, horaires, confort, places par zone et score sécurité.",
};

type Params = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined, fallback: string) =>
  (Array.isArray(value) ? value[0] : value) ?? fallback;

export default async function RecherchePage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const from = first(sp.from, "Douala");
  const to = first(sp.to, "Yaoundé");
  const zone = first(sp.zone, "");
  const date = first(sp.date, toInputDate(new Date(Date.now() + 86400000)));
  const passagers = Number(first(sp.passagers, "1")) || 1;
  const tri = (first(sp.tri, "horaire") as FilterState["tri"]) ?? "horaire";
  const confort = first(sp.confort, "")
    .split(",")
    .filter(Boolean);
  const securiteMin = Number(first(sp.securiteMin, "0")) || 0;
  const certifiees = first(sp.certifiees, "0") === "1";
  const agence = first(sp.agence, "");
  const maxPrix = Number(first(sp.maxPrix, "35000")) || 35000;

  const [cities, ranking, coverage, allTrips] = await Promise.all([
    listCities(),
    agencyRanking(),
    agencyCoverage(),
    searchTrips({
      from,
      to,
      zone: zone || undefined,
      date,
      passengers: passagers,
      sort: tri,
      amenities: confort,
      minSafety: securiteMin,
      certifiedOnly: certifiees,
      agency: agence || undefined,
    }),
  ]);
  const zoneOptions = Array.from(
    new Set(
      [...coverage.values()]
        .flat()
        .filter((branch) => branch.city.toLowerCase() === from.trim().toLowerCase())
        .map((branch) => branch.zone),
    ),
  );

  const trips = allTrips.filter((trip) => trip.priceFcfa <= maxPrix);
  const cheapest = trips.length ? Math.min(...trips.map((t) => t.priceFcfa)) : null;
  const fastest = trips.length
    ? [...trips].sort((a, b) => a.arriveAt.getTime() - a.departAt.getTime() - (b.arriveAt.getTime() - b.departAt.getTime()))[0]
    : null;
  const safest = trips.length ? [...trips].sort((a, b) => b.safetyScore - a.safetyScore)[0] : null;
  const soldOut = trips.filter((t) => t.seatsFree === 0).length;

  const state: FilterState = { from, to, zone, date, passagers, tri, confort, securiteMin, certifiees, maxPrix };

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-gradient-to-br from-forest to-moss p-5 text-white shadow-xl shadow-ink/10 sm:p-7">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange">
            {relativeDay(new Date(`${date}T12:00:00`))} · {new Date(`${date}T12:00:00`).getDate()}{" "}
            {new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { month: "long" })}
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            {from} <span className="text-orange">→</span> {to}
          </h1>
          {zone && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold text-white">
              <PinIcon className="h-3.5 w-3.5" /> Départs filtrés sur la zone « {zone} »
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {cheapest !== null && <Pill tone="orange">dès {fcfa(cheapest)}</Pill>}
          {fastest && <Pill tone="green">plus rapide {durationLabel(fastest.departAt, fastest.arriveAt)}</Pill>}
          {safest && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-paper"
              style={{ backgroundColor: scoreColor(safest.safetyScore) }}
            >
              <ShieldIcon className="h-3.5 w-3.5" /> score max {safest.safetyScore}
            </span>
          )}
          {soldOut > 0 && <Pill tone="danger">{soldOut} complet(s)</Pill>}
        </div>
      </div>

      <div className="mt-6">
        <SearchPanel
          variant="bar"
          cities={cities.map((c) => ({ name: c.name, region: c.region }))}
          zones={zoneOptions}
          initial={{ from, to, zone, date, passengers: passagers }}
        />
        {zoneOptions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
              Guichets à {from}
            </span>
            <Link
              href={`/recherche?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${date}&passagers=${passagers}`}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                zone ? "border-ink/12 bg-paper text-ink-soft hover:border-orange" : "border-orange bg-orange text-paper"
              }`}
            >
              Toutes les zones
            </Link>
            {zoneOptions.map((option) => (
              <Link
                key={option}
                href={`/recherche?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&zone=${encodeURIComponent(option)}&date=${date}&passagers=${passagers}`}
                className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                  zone === option
                    ? "border-orange bg-orange text-paper"
                    : "border-ink/12 bg-paper text-ink-soft hover:border-orange hover:text-ember"
                }`}
              >
                {option}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5">
        <FiltersBar state={state} resultCount={trips.length} cheapest={cheapest} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="space-y-4">
          {trips.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-ink/20 bg-paper p-10 text-center">
              <AlertIcon className="mx-auto h-10 w-10 text-orange" />
              <h2 className="mt-4 font-display text-xl font-extrabold">Aucun départ ne correspond à ces filtres</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                Élargissez le prix maximum, baissez le score sécurité minimum ou changez de date. Les agences publient
                leurs départs jusqu'à 6 jours à l'avance.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {[1, 2, 3].map((offset) => {
                  const next = new Date(`${date}T12:00:00`);
                  next.setDate(next.getDate() + offset);
                  return (
                    <Link
                      key={offset}
                      href={`/recherche?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${toInputDate(next)}&passagers=${passagers}`}
                      className="rounded-full border border-ink/12 bg-sand px-4 py-2 text-sm font-bold transition hover:border-orange hover:text-ember"
                    >
                      {relativeDay(next)} {next.getDate()}/{next.getMonth() + 1}
                    </Link>
                  );
                })}
                <Link
                  href="/assistant"
                  className="inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
                >
                  <SparkIcon className="h-4 w-4" /> Demander à AfriVoyage IA
                </Link>
              </div>
            </div>
          ) : (
            trips.map((trip, index) => (
              <Reveal key={trip.id} delay={Math.min(index * 60, 320)}>
                <TripCard trip={trip} />
              </Reveal>
            ))
          )}

          {trips.length > 0 && (
            <div className="rounded-[26px] border border-ink/12 bg-clay/40 p-6">
              <p className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-[0.14em] text-forest">
                <TrophyIcon className="h-4 w-4" /> Le saviez-vous ?
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Si une zone du bus est complète, elle se ferme automatiquement et une compensation vous est proposée :
                1 000 FCFA de réduction sur une autre zone ou un embarquement prioritaire. Vous pouvez aussi rejoindre la
                liste d'attente d'une zone précise — un SMS part dès qu'une place se libère.
              </p>
            </div>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-28">
          <div className="rounded-[26px] border border-ink/12 bg-ink p-5 text-sand">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold">
              <SparkIcon className="h-4 w-4" /> AfriVoyage IA
            </p>
            <p className="mt-3 font-display text-lg font-extrabold leading-snug text-paper">
              Dites-lui votre contrainte, elle choisit le bus.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-sand/70">
              « Je dois être à {to} avant 9 h » · « le moins cher avec Wi-Fi » · « 5 places en famille samedi »
            </p>
            <Link
              href={`/assistant?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-orange px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
            >
              Ouvrir l'assistante <ChevronIcon className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-[26px] border border-ink/12 bg-paper p-5">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">Top agences du mois</p>
            <ol className="mt-3 space-y-3">
              {ranking.slice(0, 4).map((agency) => (
                <li key={agency.id} className="flex items-center gap-3">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-clay font-display text-[11px] font-extrabold">
                    {agency.monthlyRank ?? "–"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{agency.name}</p>
                    <p className="text-[11px] text-ink-soft">
                      ponctualité {agency.punctuality}% · sécurité {agency.safety}%
                    </p>
                  </div>
                  {agency.certified ? <Pill tone="green">🏅</Pill> : <Pill tone="danger">{agency.speedAlerts}</Pill>}
                </li>
              ))}
            </ol>
            <Link href="/agences" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-forest transition hover:text-orange">
              Voir le classement complet <ChevronIcon className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-[26px] border border-ink/12 bg-paper p-5">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
              <ClockIcon className="h-4 w-4 text-orange" /> Prochains départs toutes destinations
            </p>
            <ul className="mt-3 space-y-2.5">
              {allTrips.slice(0, 5).map((trip) => (
                <li key={trip.id}>
                  <Link href={`/trajet/${trip.id}`} className="group flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold group-hover:text-orange">
                        {trip.origin} → {trip.destination}
                      </span>
                      <span className="block text-[11px] text-ink-soft">
                        {fmtTime(trip.departAt)} · {trip.agency.name}
                      </span>
                    </span>
                    <span className="shrink-0 font-display text-xs font-extrabold">{fcfa(trip.priceFcfa).replace(" FCFA", "")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[26px] border border-forest/25 bg-forest/8 p-5">
            <SectionTitle eyebrow="" title={<span className="text-base">Anti-surréservation</span>} />
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Les sièges sont verrouillés en base au moment de la réservation : deux voyageurs ne peuvent jamais obtenir
              la même place. Un paiement échoué libère immédiatement les sièges retenus.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
