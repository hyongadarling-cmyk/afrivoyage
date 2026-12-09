import { notFound } from "next/navigation";
import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { PartnerMarket } from "@/components/PartnerMarket";
import { Reveal } from "@/components/Reveal";
import { SectionTitle } from "@/components/Shared";
import { ClockIcon, MealIcon, UsersIcon, WalletIcon } from "@/components/Icons";
import { currentUser } from "@/lib/auth";
import { listPartners, networkVolumes, PARTNER_IMAGES, PARTNER_PLANS, partnerCities } from "@/lib/partners";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Restaurants partenaires des arrêts — AfriVoyage",
  description:
    "Commandez votre repas avant le départ : les restaurants des arrêts nutrition connaissent l'heure d'arrivée du bus et le nombre de passagers.",
};

export default async function RestaurantsPage() {
  if (!PARTNERS) notFound();
  const [restaurants, cities, volumes, user] = await Promise.all([
    listPartners("restaurant"),
    partnerCities(),
    networkVolumes(),
    currentUser(),
  ]);
  const stopPartners = restaurants.filter((restaurant) => Boolean(restaurant.stopServed));

  return (
    <div>
      <section className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-forest to-moss text-sand lg:rounded-none">
        <img loading="lazy" decoding="async" src={PARTNER_IMAGES.foodTilapia} alt="Poisson braisé sur un grill, restaurant partenaire d'un arrêt nutrition" className="absolute inset-0 h-full w-full object-cover opacity-30" style={{ animation: "var(--animate-kenburns)" }} />
        <div className="absolute inset-0 bg-gradient-to-r from-moss via-moss/85 to-transparent" />
        <div className="relative mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">
            <MealIcon className="h-4 w-4" /> Arrêts nutrition
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-paper sm:text-5xl">
            Le repas est prêt quand le bus se gare
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-sand/70">
            Chaque restaurant partenaire reçoit à l'avance le nombre de passagers et l'heure d'arrivée exacte du bus. Vous
            commandez depuis l'app avant le départ, vous mangez chaud, et l'arrêt reste court pour tout le monde.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <span className="rounded-full border border-sand/20 bg-sand/10 px-4 py-2 text-xs font-extrabold text-sand">
              {volumes.restaurants} restaurants partenaires
            </span>
            <span className="rounded-full border border-sand/20 bg-sand/10 px-4 py-2 text-xs font-extrabold text-sand">
              {stopPartners.length} sur un arrêt du réseau
            </span>
            <span className="rounded-full border border-sand/20 bg-sand/10 px-4 py-2 text-xs font-extrabold text-sand">
              Commission plateforme 12 à 15 %
            </span>
            <span className="rounded-full border border-sand/20 bg-sand/10 px-4 py-2 text-xs font-extrabold text-sand">
              Volume déjà généré : {fcfa(volumes.orderVolume)}
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
        <Reveal>
          <SectionTitle
            eyebrow="Commander & payer"
            title={
              <>
                Menus des arrêts, <span className="text-orange">commande en un geste</span>
              </>
            }
            text="Choisissez le restaurant de votre arrêt, votre menu et le nombre de couverts. Le paiement passe par Mobile Money ou carte, la commande est transmise automatiquement au restaurant avec l'heure d'arrivée estimée du bus."
          />
        </Reveal>

        <div className="mt-10">
          <PartnerMarket
            kind="restaurant"
            partners={JSON.parse(JSON.stringify(restaurants))}
            events={[]}
            cities={cities}
            plans={PARTNER_PLANS}
            authed={Boolean(user)}
          />
        </div>

        <div className="mt-16 grid gap-5 lg:grid-cols-4">
          {[
            { icon: ClockIcon, title: "Heure d'arrivée connue", text: "Le restaurant reçoit l'ETA du bus, mise à jour en direct si la route prend du retard." },
            { icon: UsersIcon, title: "Couverts comptés", text: "Nombre exact de passagers et de commandes : moins de pertes, moins d'attente." },
            { icon: WalletIcon, title: "Paiement déjà encaissé", text: "La commande est payée dans l'app : le restaurant ne gère aucune monnaie à bord." },
            { icon: MealIcon, title: "Menu visible sur le trajet", text: "Les menus apparaissent sur la fiche du trajet, dans la liste des arrêts prévus." },
          ].map((item, index) => (
            <Reveal key={item.title} delay={index * 80}>
              <div className="h-full rounded-[24px] border border-ink/12 bg-paper p-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange/12 text-ember">
                  <item.icon className="h-5 w-5" />
                </span>
                <h2 className="mt-3 font-display text-sm font-extrabold">{item.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{item.text}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-ink/12 bg-clay/50 p-6">
            <div>
              <h2 className="font-display text-xl font-extrabold">Vous tenez un restaurant sur une route du réseau ?</h2>
              <p className="mt-1.5 max-w-2xl text-sm text-ink-soft">
                Rejoignez le plan « Partenaire de route » : menu en ligne, commandes transmises avant l'arrivée du bus et
                commission réduite à 12 %. Le formulaire d'inscription est juste au-dessus, section « Devenir restaurant
                partenaire ».
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a href="#partenariat" className="rounded-full bg-forest px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-moss">
                Devenir partenaire
              </a>
              <Link href="/hotels" className="rounded-full border border-ink/15 bg-paper px-5 py-2.5 font-display text-sm font-extrabold transition hover:border-orange hover:text-ember">
                Hôtels partenaires
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
