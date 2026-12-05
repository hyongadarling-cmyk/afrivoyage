import { and, desc, eq, ilike, sql } from "drizzle-orm";
import { db } from "@/db";
import { offers, partners } from "@/db/schema";

export const OFFER_TYPES = {
  hebergement: { label: "Hébergements", single: "Appartement / logement", emoji: "🏠", unit: "nuit" },
  activite: { label: "Activités", single: "Activité / excursion", emoji: "🏝️", unit: "personne" },
  circuit: { label: "Voyages organisés", single: "Circuit / séjour", emoji: "🧭", unit: "personne" },
  transport: { label: "Transports", single: "Chauffeur, location, transfert", emoji: "🚗", unit: "trajet" },
} as const;
export type OfferType = keyof typeof OFFER_TYPES;
export const isOfferType = (v: unknown): v is OfferType => typeof v === "string" && v in OFFER_TYPES;
export const UNITS = ["nuit", "personne", "jour", "trajet"] as const;

const publicCols = {
  id: offers.id,
  type: offers.type,
  title: offers.title,
  city: offers.city,
  priceFcfa: offers.priceFcfa,
  unit: offers.unit,
  duration: offers.duration,
  capacity: offers.capacity,
  hasCover: sql<boolean>`${offers.cover} is not null`,
  partnerName: partners.name,
  partnerSlug: partners.slug,
  partnerCity: partners.city,
};

/* Seules les offres actives d'un partenaire publié sont visibles */
export async function listOffers(filter: { type?: string; city?: string; q?: string; partnerSlug?: string }) {
  const conditions = [eq(offers.status, "actif"), eq(partners.status, "actif")];
  if (isOfferType(filter.type)) conditions.push(eq(offers.type, filter.type));
  if (filter.city) conditions.push(eq(offers.city, filter.city));
  if (filter.q) conditions.push(ilike(offers.title, `%${filter.q.replace(/[%_]/g, "")}%`));
  if (filter.partnerSlug) conditions.push(eq(partners.slug, filter.partnerSlug));
  return db.select(publicCols).from(offers).innerJoin(partners, eq(offers.partnerId, partners.id)).where(and(...conditions)).orderBy(desc(offers.createdAt)).limit(60);
}

export async function getOffer(id: number) {
  const [row] = await db
    .select({ ...publicCols, description: offers.description, included: offers.included, excluded: offers.excluded, status: offers.status, partnerId: partners.id, partnerOwnerId: partners.ownerId, partnerStatus: partners.status, partnerPhone: partners.contactPhone, commissionPct: partners.commissionPct })
    .from(offers)
    .innerJoin(partners, eq(offers.partnerId, partners.id))
    .where(eq(offers.id, id))
    .limit(1);
  return row ?? null;
}

export async function offersOfPartner(partnerId: number) {
  return db.select({ ...publicCols, description: offers.description, included: offers.included, excluded: offers.excluded, status: offers.status }).from(offers).innerJoin(partners, eq(offers.partnerId, partners.id)).where(eq(offers.partnerId, partnerId)).orderBy(desc(offers.createdAt));
}
