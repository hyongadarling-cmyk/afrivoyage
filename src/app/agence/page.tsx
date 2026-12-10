import type { Metadata } from "next";
import { AgencyConsole, type ConsoleData } from "@/components/AgencyConsole";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { currentUser } from "@/lib/auth";
import Link from "next/link";
import { getAgencyProfile, profileGaps } from "@/lib/agencyProfile";
import { agencyConsole, listCities } from "@/lib/data";
import { AGENCY_PLANS, agencySubscriptions } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Console agence — AfriVoyage",
  description:
    "Tableau de bord agence : tickets vendus, recettes, taux de remplissage, gestion des bus et des sièges, validation QR à l'embarquement, alertes de conduite.",
};

export default async function AgencyPage({ searchParams }: { searchParams: Promise<{ tab?: string; section?: string }> }) {
  const { tab, section } = await searchParams;
  const user = await currentUser();
  const isAgency = user?.role === "agency" && Boolean(user.agencyId);
  const gaps = isAgency && user?.agencyId ? profileGaps(await getAgencyProfile(user.agencyId), true) : [];
  if (!isAgency && user?.role !== "admin") {
    /* Les chiffres d'une agence ne sont visibles que par elle (ou par l'administrateur) */
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange">Espace agence partenaire</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-ink">Connectez-vous avec votre compte agence</h1>
        <p className="mt-3 text-sm text-ink-soft">Vente au guichet, départs en série, embarquement et suivi des réservations.</p>
        <a href="/connexion?next=/agence" className="mt-6 inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-white">Se connecter</a>
        <p className="mt-3 text-xs text-ink-soft">Pas encore partenaire ? Créez un compte agence depuis la page de connexion.</p>
      </div>
    );
  }
  const agencyId = isAgency ? (user!.agencyId as number) : 1;
  const [data, cities, subs] = await Promise.all([
    agencyConsole(agencyId),
    listCities(),
    agencySubscriptions(agencyId),
  ]);
  const serialized = {
    ...(JSON.parse(JSON.stringify(data)) as ConsoleData),
    subscriptions: JSON.parse(JSON.stringify(subs)),
  } as ConsoleData;

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange">Espace agence partenaire</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Console d'exploitation
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Plus de carnets papier : places gérées numériquement en temps réel, anti-surréservation automatique,
            statistiques de demande par corridor, validation des billets QR et suivi des alertes de conduite.
          </p>
        </div>
        <p className="rounded-2xl border border-ink/12 bg-paper px-4 py-3 text-xs font-semibold text-ink-soft">
          Connecté en tant que{" "}
          <span className="font-bold text-ink">{user?.role === "agency" ? user.name : "visiteur (démo)"}</span>
        </p>
      </div>

      {isAgency && gaps.length > 0 && (
        <Link href="/agence/profil" className="mx-auto mb-4 block max-w-3xl rounded-2xl bg-orange/15 p-4 text-sm font-extrabold text-ink">Complétez votre fiche agence pour être visible des voyageurs : il manque {gaps.join(", ")}. →</Link>
      )}
      {isAgency && (
        <div className="mx-auto mb-4 flex max-w-3xl flex-wrap gap-2">
          <Link href="/agence/manifeste" className="rounded-full border border-forest px-4 py-2 text-xs font-extrabold text-forest">Manifeste passagers</Link>
          <Link href="/agence/suivi" className="rounded-full border border-forest px-4 py-2 text-xs font-extrabold text-forest">Suivi du bus</Link>
          <Link href="/agence/colis" className="rounded-full border border-forest px-4 py-2 text-xs font-extrabold text-forest">Colis par bus</Link>
        </div>
      )}
      <AgencyConsole
        key={`${tab ?? ""}-${section ?? ""}`}
        data={serialized}
        cities={cities.map((city) => ({ id: city.id, name: city.name }))}
        demo={!isAgency}
        plans={AGENCY_PLANS}
        initialTab={tab}
        initialSection={section}
      />
    </div>
  );
}
