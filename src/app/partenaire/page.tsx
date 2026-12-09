import { notFound } from "next/navigation";
import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { AvailabilityManager } from "@/components/AvailabilityManager";
import { blockedOf } from "@/lib/availability";
import { OfferManager } from "@/components/OfferManager";
import { offersOfPartner } from "@/lib/offers";
import { PartnerEditor, PartnerOrders, type PartnerOrderRow } from "@/components/PartnerEditor";
import { currentUser } from "@/lib/auth";
import { partnerOfOwner } from "@/lib/partners";
import { partnerStats } from "@/lib/partnerStats";
import { PartnerDashboard } from "@/components/PartnerDashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon établissement — AfriVoyage", robots: { index: false } };

export default async function PartnerSpace() {
  if (!PARTNERS) notFound();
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
  const myOffers = await offersOfPartner(partner.id);
  const blocked = await blockedOf(partner.id);
  const stats = await partnerStats(partner.id);
  const recent = await db.select().from(orders).where(eq(orders.partnerId, partner.id)).orderBy(desc(orders.createdAt)).limit(30);
  const rows: PartnerOrderRow[] = recent.map((o) => ({
    id: o.id,
    ref: o.ref,
    label: o.label,
    quantity: o.quantity,
    amount: o.amount,
    status: o.status,
    createdAt: o.createdAt.toISOString(),
    guestName: String(o.meta?.guestName ?? ""),
    guestPhone: String(o.meta?.guestPhone ?? ""),
    checkIn: String(o.meta?.checkIn ?? ""),
    notes: String(o.meta?.notes ?? ""),
  }));
  const status = partner.status === "actif" ? "Publié" : partner.status === "en attente" ? "En cours de vérification" : partner.status === "refuse" ? `Refusé${partner.verificationNote ? ` : ${partner.verificationNote}` : ""}` : "Suspendu";

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-ink">{partner.name}</h1>
        <p className="mt-1 text-sm text-ink-soft">Statut : <b>{status}</b> · <Link href={`/partenaires/${partner.slug}`} className="font-bold text-forest underline">Voir ma page</Link></p>
      </div>
      <PartnerDashboard s={stats} rating={partner.rating} reviewCount={partner.reviewCount} kind={partner.kind} />
      <PartnerEditor initial={{ kind: partner.kind, description: partner.description, openingHours: partner.openingHours, stopServed: partner.stopServed, address: partner.address, contactPhone: partner.contactPhone, priceFromFcfa: partner.priceFromFcfa, capacity: partner.capacity, coverUrl: partner.coverUrl, logoUrl: partner.logoUrl, gallery: partner.gallery ?? [], offers: partner.offers ?? [] }} />
      <AvailabilityManager rows={blocked} />
      <OfferManager rows={myOffers} published={partner.status === "actif"} />
      <section>
        <h2 className="mb-2 font-display text-lg font-extrabold text-ink">Demandes de réservation et commandes</h2>
        <PartnerOrders rows={rows} />
      </section>
    </div>
  );
}
