import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/ProfileForm";
import { ChevronIcon, QrIcon, ShieldIcon, SparkIcon } from "@/components/Icons";
import { currentUser } from "@/lib/auth";
import { agencyRanking } from "@/lib/data";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mon profil — AfriVoyage",
  description: "Préférences voyageur, mémoire d'AfriVoyage IA, contact de confiance, selfie de contrôle et AfriRewards.",
};

export default async function ProfilePage() {
  const user = await currentUser();
  if (!user) redirect("/connexion?next=%2Fprofil");
  const ranking = await agencyRanking();

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-12">
      <header className="rounded-3xl bg-gradient-to-br from-forest to-moss p-5 text-white shadow-xl shadow-ink/10 sm:p-7 mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange">Mon compte voyageur</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{user.name}</h1>
          <p className="mt-2 text-sm text-white/80">
            {user.email} · {user.phone ?? "aucun numéro enregistré"} ·{" "}
            {user.role === "agency" ? "compte agence" : "compte voyageur"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/mes-voyages"
            className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-4 py-2.5 font-display text-xs font-extrabold transition hover:border-forest hover:text-forest"
          >
            <QrIcon className="h-4 w-4" /> Mes billets
          </Link>
          <Link
            href="/assistant"
            className="inline-flex items-center gap-2 rounded-full bg-orange px-4 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-ember"
          >
            <SparkIcon className="h-4 w-4" /> AfriVoyage IA <ChevronIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1.5fr_.5fr] lg:items-start">
        <ProfileForm
          profile={{
            name: user.name,
            phone: user.phone,
            seatPreference: user.seatPreference,
            language: user.language,
            favoriteAgency: user.favoriteAgency,
            trustedContactName: user.trustedContactName,
            trustedContactPhone: user.trustedContactPhone,
            frequentMember: user.frequentMember,
            selfieRef: user.selfieRef,
            loyaltyPoints: user.loyaltyPoints,
            tripsCount: user.tripsCount,
          }}
          agencies={ranking.map((agency) => agency.name)}
        />

        <aside className="space-y-5 lg:sticky lg:top-28">
          <div className="rounded-[26px] border border-ink/12 bg-ink p-6 text-sand">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold">
              <ShieldIcon className="h-4 w-4" /> Sécurité & données
            </p>
            <ul className="mt-4 space-y-3 text-sm text-sand/70">
              <li>· Paiements chiffrés en transit et au repos, aucune donnée bancaire stockée chez AfriVoyage.</li>
              <li>· Le selfie de contrôle n'est visible que par le chauffeur au moment du scan.</li>
              <li>· Votre position GPS n'est transmise qu'après appui sur le bouton SOS.</li>
              <li>· Historique complet des transactions et des reçus SMS, exportable pour un litige.</li>
            </ul>
          </div>

          <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
            <p className="font-display text-sm font-extrabold">Conditions & remboursements</p>
            <ul className="mt-3 space-y-2 text-sm text-ink-soft">
              <li>· Annulation gratuite jusqu'à 24 h avant le départ.</li>
              <li>· 70 % remboursés entre 24 h et 3 h avant le départ.</li>
              <li>· Report gratuit une fois à moins de 3 h.</li>
              <li>· Remboursement Mobile Money sous 48 h, garanti par la caution numérique de l'agence.</li>
            </ul>
            <p className="mt-4 rounded-2xl bg-sand/70 p-3 text-xs font-semibold text-ink-soft">
              Abonnement Voyageur fréquent : {fcfa(2500)}/mois, résiliable à tout moment depuis cette page.
            </p>
          </div>

          <div className="rounded-[26px] border border-forest/25 bg-forest/8 p-6">
            <p className="font-display text-sm font-extrabold text-forest">Besoin d'aide sur une réservation ?</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Le centre d'aide est contextualisé : depuis « Mes voyages », chaque réservation dispose d'un bouton
              d'assistance pré-rempli avec la référence, le montant et la transaction CinetPay.
            </p>
            <Link href="/mes-voyages" className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-forest hover:text-orange">
              Ouvrir mes voyages <ChevronIcon className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
