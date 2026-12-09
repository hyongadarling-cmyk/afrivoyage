import { notFound } from "next/navigation";
import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { PartnerMarket } from "@/components/PartnerMarket";
import { Reveal } from "@/components/Reveal";
import { SectionTitle, StatBlock } from "@/components/Shared";
import { PinIcon, ShieldIcon, SparkIcon, WalletIcon } from "@/components/Icons";
import { currentUser } from "@/lib/auth";
import { listPartners, networkVolumes, PARTNER_IMAGES, PARTNER_PLANS, partnerCities } from "@/lib/partners";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hôtels partenaires — AfriVoyage",
  description:
    "Réservez et payez votre hôtel à destination depuis l'application, et devenez partenaire AfriVoyage pour remplir vos chambres avec les voyageurs du réseau.",
};

export default async function HotelsPage() {
  if (!PARTNERS) notFound();
  const [hotels, cities, volumes, user] = await Promise.all([
    listPartners("hotel"),
    partnerCities(),
    networkVolumes(),
    currentUser(),
  ]);

  return (
    <div>
      <section className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-forest to-moss text-sand lg:rounded-none">
        <img loading="lazy" decoding="async" src={PARTNER_IMAGES.hotelPool} alt="Piscine d'un hôtel partenaire au Cameroun" className="absolute inset-0 h-full w-full object-cover opacity-35" style={{ animation: "var(--animate-kenburns)" }} />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-transparent" />
        <div className="relative mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">
            <PinIcon className="h-4 w-4" /> À destination
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-paper sm:text-5xl">
            L'hôtel est réservé avant même que le bus n'arrive en ville
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-sand/70">
            Publicité géolocalisée poussée à l'arrivée, réservation et paiement Mobile Money dans l'application,
            commission annoncée à l'avance. Les hôtels partenaires voient leurs chambres remplies par les voyageurs du
            réseau AfriVoyage.
          </p>
          <dl className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { value: String(volumes.hotels), label: "Hôtels partenaires", hint: "Douala, Yaoundé, Kribi, Buéa, Dschang, Garoua" },
              { value: String(volumes.restaurants), label: "Restaurants de route", hint: "Arrêts nutrition et food courts de gare" },
              { value: String(volumes.events), label: "Événements publiés", hint: "Agences, hôtels et restaurants" },
              { value: fcfa(volumes.orderVolume), label: "Volume partenaire", hint: `${volumes.orderCount} commande(s) payée(s) dans l'app` },
            ].map((item) => (
              <div key={item.label} className="rounded-[22px] border border-sand/14 bg-sand/6 p-4 backdrop-blur">
                <dd className="font-display text-2xl font-extrabold leading-none text-paper">{item.value}</dd>
                <dt className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-sand/55">{item.label}</dt>
                <p className="mt-1 text-[11px] text-sand/45">{item.hint}</p>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
        <Reveal>
          <SectionTitle
            eyebrow="Réserver & payer dans l'app"
            title={
              <>
                Hôtels partenaires, <span className="text-forest">prix nets et paiement Mobile Money</span>
              </>
            }
            text="Filtrez par ville, comparez les notes et les services, puis payez en MTN MoMo, Orange Money ou carte. La confirmation part par SMS, même sans connexion internet."
          />
        </Reveal>

        <div className="mt-10">
          <PartnerMarket
            kind="hotel"
            partners={JSON.parse(JSON.stringify(hotels))}
            events={[]}
            cities={cities}
            plans={PARTNER_PLANS}
            authed={Boolean(user)}
          />
        </div>

        <div className="mt-16 grid gap-5 lg:grid-cols-3">
          {[
            { icon: SparkIcon, title: "Publicité géolocalisée", text: "Quand le bus entre en ville, les voyageurs reçoivent une sélection d'hôtels à proximité de la gare, avec le tarif net et la disponibilité réelle.", tone: "orange" },
            { icon: WalletIcon, title: "Paiement & versement", text: "Le voyageur paie dans l'app, la commission est prélevée à la source et le reste est versé sur le Mobile Money de l'hôtel sous 48 h.", tone: "green" },
            { icon: ShieldIcon, title: "Confiance vérifiée", text: "Chaque partenaire fournit un contact vérifié par SMS, ses photos réelles et accepte la politique d'annulation AfriVoyage (90 % remboursés jusqu'à 48 h avant).", tone: "sky" },
          ].map((item, index) => (
            <Reveal key={item.title} delay={index * 90}>
              <div className="h-full rounded-[26px] border border-ink/12 bg-paper p-6">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest/10 text-forest">
                  <item.icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 font-display text-lg font-extrabold">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.text}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatBlock value={fcfa(10000)} label="Formule Vitrine" hint="Fiche + photos + réservation en ligne, 15 % de commission" />
            <StatBlock value={fcfa(25000)} label="Partenaire de route" hint="12 % de commission, commandes transmises avant l'arrivée" tone="orange" />
            <StatBlock value={fcfa(45000)} label="Premium géolocalisé" hint="10 % de commission, publicité à destination et mise en avant IA" tone="green" />
            <StatBlock value="48 h" label="Délai de versement" hint="Reversement Mobile Money après chaque séjour confirmé" />
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-ink/12 bg-clay/50 p-6">
            <div>
              <h2 className="font-display text-xl font-extrabold">Aussi sur AfriVoyage</h2>
              <p className="mt-1.5 text-sm text-ink-soft">
                Les restaurants partenaires des arrêts nutrition et les événements organisés par les agences, hôtels et
                restaurants se réservent et se paient de la même façon.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/restaurants" className="rounded-full bg-orange px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-ember">
                Restaurants de route
              </Link>
              <Link href="/evenements" className="rounded-full border border-ink/15 bg-paper px-5 py-2.5 font-display text-sm font-extrabold transition hover:border-forest hover:text-forest">
                Événements
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
