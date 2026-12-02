import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { PartnerEditor } from "@/components/PartnerEditor";
import { currentUser } from "@/lib/auth";
import { partnerOfOwner } from "@/lib/partners";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon établissement — AfriVoyage", robots: { index: false } };

export default async function PartnerSpace() {
  const user = await currentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Espace partenaire</h1>
        <Link href="/connexion?next=/partenaire" className="mt-6 inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-white">Se connecter</Link>
      </div>
    );
  }
  const partner = await partnerOfOwner(user.id);
  if (!partner) {
    return <div className="mx-auto max-w-md px-4 py-20 text-center text-sm text-ink-soft">Aucun hôtel ou restaurant n&apos;est lié à ce compte. Inscrivez-vous depuis la page Hôtels ou Restaurants.</div>;
  }
  const recent = await db.select().from(orders).where(eq(orders.partnerId, partner.id)).orderBy(desc(orders.createdAt)).limit(30);
  const status = partner.status === "actif" ? "Publié" : partner.status === "en attente" ? "En cours de vérification" : partner.status === "refuse" ? `Refusé${partner.verificationNote ? ` : ${partner.verificationNote}` : ""}` : "Suspendu";

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-ink">{partner.name}</h1>
        <p className="mt-1 text-sm text-ink-soft">Statut : <b>{status}</b> · <Link href={`/partenaires/${partner.slug}`} className="font-bold text-forest underline">Voir ma page</Link></p>
      </div>
      <PartnerEditor initial={{ kind: partner.kind, description: partner.description, openingHours: partner.openingHours, stopServed: partner.stopServed, address: partner.address, priceFromFcfa: partner.priceFromFcfa, capacity: partner.capacity, coverUrl: partner.coverUrl, logoUrl: partner.logoUrl, offers: partner.offers ?? [] }} />
      <section>
        <h2 className="font-display text-lg font-extrabold text-ink">Commandes et réservations</h2>
        <ul className="mt-2 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
          {recent.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 p-3 text-sm"><span className="min-w-0 truncate"><b>{o.ref}</b> · {o.label}</span><span className="shrink-0 font-extrabold">{fcfa(o.amount)}</span></li>
          ))}
          {!recent.length && <li className="p-3 text-sm text-ink-soft">Aucune commande pour le moment.</li>}
        </ul>
      </section>
    </div>
  );
}
