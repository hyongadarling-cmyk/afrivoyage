import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { PartnerMarket } from "@/components/PartnerMarket";
import { Reveal } from "@/components/Reveal";
import { SectionTitle } from "@/components/Shared";
import { BellIcon, BusIcon, ChevronIcon, UsersIcon } from "@/components/Icons";
import { currentUser } from "@/lib/auth";
import { listEvents, listPartners, networkVolumes, PARTNER_IMAGES, partnerCities } from "@/lib/partners";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Événements des agences, hôtels et restaurants — AfriVoyage",
  description:
    "Concerts, dîners, week-ends plage, formations sécurité : réservez et payez vos billets d'événements organisés par les partenaires AfriVoyage.",
};

export default async function EventsPage() {
  const [eventRows, cities, volumes, user, partners] = await Promise.all([
    listEvents(),
    partnerCities(),
    networkVolumes(),
    currentUser(),
    listPartners(),
  ]);

  const serialized = JSON.parse(
    JSON.stringify(
      eventRows.map((row) => ({
        id: row.event.id,
        title: row.event.title,
        kind: row.event.kind,
        city: row.event.city,
        venue: row.event.venue,
        startsAt: row.event.startsAt,
        priceFcfa: row.event.priceFcfa,
        seatsTotal: row.event.seatsTotal,
        seatsSold: row.event.seatsSold,
        image: row.event.image,
        description: row.event.description,
        partnerName: row.partnerName,
        partnerKind: row.partnerKind,
        agencyName: row.agencyName,
      })),
    ),
  );

  const byKind = eventRows.reduce<Record<string, number>>((acc, row) => {
    acc[row.event.kind] = (acc[row.event.kind] ?? 0) + 1;
    return acc;
  }, {});
  const seatsLeft = eventRows.reduce((sum, row) => sum + Math.max(0, row.event.seatsTotal - row.event.seatsSold), 0);

  return (
    <div>
      <section className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-forest to-moss text-sand lg:rounded-none">
        <img loading="lazy" decoding="async" src={PARTNER_IMAGES.eventConcert} alt="Concert organisé par un partenaire AfriVoyage" className="absolute inset-0 h-full w-full object-cover opacity-30" style={{ animation: "var(--animate-kenburns)" }} />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-transparent" />
        <div className="relative mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">
            <BellIcon className="h-4 w-4" /> Billetterie partenaire
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-paper sm:text-5xl">
            Les événements des agences, des hôtels et des restaurants
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-sand/70">
            Départs spéciaux en musique, dîners au bord de l'eau, week-ends plage avec navette, formations à la conduite
            défensive : tout se réserve et se paie dans la même application, avec le même reçu SMS.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <span className="rounded-full border border-sand/20 bg-sand/10 px-4 py-2 text-xs font-extrabold text-sand">
              {volumes.events} événements publiés
            </span>
            <span className="rounded-full border border-sand/20 bg-sand/10 px-4 py-2 text-xs font-extrabold text-sand">
              {seatsLeft} places encore disponibles
            </span>
            {Object.entries(byKind).map(([label, count]) => (
              <span key={label} className="rounded-full border border-sand/20 bg-sand/10 px-4 py-2 text-xs font-extrabold text-sand">
                {count} événement(s) {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
        <Reveal>
          <SectionTitle
            eyebrow="Billetterie payée dans l'app"
            title={
              <>
                Réservez vos places, <span className="text-orange">le QR arrive par SMS</span>
              </>
            }
            text="Chaque billet d'événement est nominatif, payé en Mobile Money ou par carte, et rattaché à votre portefeuille de voyages. Commission billetterie : 8 %."
          />
        </Reveal>

        <div className="mt-10">
          <PartnerMarket kind="event" partners={[]} events={serialized} cities={cities} plans={[]} authed={Boolean(user)} />
        </div>

        <div className="mt-16 grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
          <Reveal>
            <div className="h-full rounded-[28px] border border-ink/12 bg-paper p-7">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">
                <BusIcon className="h-4 w-4" /> Pour les agences
              </p>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight">
                Publiez un départ spécial et vendez-le comme un événement
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Un départ de nuit avec orchestre à bord, une excursion plage avec navette, une formation pour vos
                chauffeurs : depuis la console agence, onglet « Événements », vous publiez le titre, la ville, la date, le
                prix et le nombre de places. La billetterie est encaissée dans l'app, les places se remplissent en temps
                réel et la recette apparaît dans votre tableau de bord.
              </p>
              <Link
                href="/agence"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-orange px-5 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
              >
                Ouvrir la console agence <ChevronIcon className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>

          <Reveal delay={90}>
            <div className="h-full rounded-[28px] border border-ink/12 bg-forest/8 p-7">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-forest">
                <UsersIcon className="h-4 w-4" /> Pour les hôtels & restaurants
              </p>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight">
                Un événement publié, c'est une salle pleine
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Les formules « Premium géolocalisé » et « Partenaire de route » incluent la publication d'événements sur
                cette page et leur mise en avant par AfriVoyage IA quand un voyageur demande quoi faire à destination.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-ink-soft">
                {partners.slice(0, 4).map((partner) => (
                  <li key={partner.id} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2">
                    <span className="truncate font-semibold">{partner.name}</span>
                    <span className="shrink-0 text-xs font-bold text-forest">
                      plan {partner.plan} · {fcfa(partner.priceFromFcfa)}
                    </span>
                  </li>
                ))}
              </ul>
              {PARTNERS && (
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/hotels#partenariat" className="rounded-full bg-forest px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-moss">
                  Partenariat hôtel
                </Link>
                <Link href="/restaurants#partenariat" className="rounded-full border border-forest/40 bg-paper px-5 py-2.5 font-display text-sm font-extrabold text-forest transition hover:bg-forest hover:text-paper">
                  Partenariat restaurant
                </Link>
              </div>
              )}
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
