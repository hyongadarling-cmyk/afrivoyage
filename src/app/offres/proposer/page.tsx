import { notFound } from "next/navigation";
import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { OrganizerForm } from "@/components/OrganizerForm";
import { currentUser } from "@/lib/auth";
import { partnerOfOwner } from "@/lib/partners";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Proposer mes offres — AfriVoyage" };

export default async function ProposePage() {
  if (!PARTNERS) notFound();
  const user = await currentUser();
  const partner = user ? await partnerOfOwner(user.id) : null;
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1 className="font-display text-2xl font-extrabold text-ink">Proposer mes offres</h1>
      <p className="mt-2 text-sm text-ink-soft">Guide, loueur de voitures, chauffeur, propriétaire d&apos;appartement ou organisateur de circuits : publiez vos offres et recevez des demandes de voyageurs. L&apos;équipe AfriVoyage vérifie votre profil avant publication.</p>
      <div className="mt-6">
        {!user ? (
          <Link href="/connexion?mode=signup&next=/offres/proposer" className="inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-ink">Créer un compte pour commencer</Link>
        ) : partner ? (
          <p className="rounded-2xl bg-sand p-4 text-sm text-ink">Votre compte gère déjà « {partner.name} ». <Link href="/partenaire" className="font-extrabold text-forest underline">Ajouter des offres</Link></p>
        ) : (
          <OrganizerForm defaultPhone={user.phone ?? ""} />
        )}
      </div>
    </div>
  );
}
