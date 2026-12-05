import { and, desc, eq, getTableColumns, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { agencies, events, notifications, orders, partners, subscriptions } from "@/db/schema";
import { BookingError } from "@/lib/booking";
import { refCode } from "@/lib/utils";

const px = (id: number, w = 1100, h = 760) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${h}`;

export const PARTNER_IMAGES = {
  hotelPool: px(1714976),
  hotelResort: px(2259226),
  hotelNight: px(7974839),
  hotelPink: px(297985),
  hotelPalms: px(258154),
  hotelBeach: px(6821435),
  foodPlate: px(5041489),
  foodGrill: px(16627892),
  foodGourmet: px(20067063),
  foodTilapia: px(8352777),
  foodSeafood: px(23418918),
  foodFries: px(29852479),
  eventConcert: px(4218027),
  eventFestival: px(34015049),
  eventCrowd: px(5192291),
  eventNight: px(32399568),
};

export type Plan = {
  key: string;
  name: string;
  priceFcfa: number;
  period: string;
  commissionPct?: number;
  perks: string[];
  highlight?: boolean;
};

export const AGENCY_PLANS: Plan[] = [
  {
    key: "pro",
    name: "Agence",
    priceFcfa: 50000,
    period: "/mois",
    highlight: true,
    perks: [
      "Tableau de bord complet : tickets, recettes, remplissage",
      "Prix, bus, places et informations modifiables à tout moment",
      "Chat du réseau et tableau de bord reliant toutes vos villes",
      "Boost dans les résultats de recherche et badge prioritaire",
      "Alertes de conduite en temps réel (vitesse, fatigue)",
      "Co-voiturage inter-agences avec partage de recette",
      "Validation QR à l'embarquement",
    ],
  },
];

export const PARTNER_PLANS: Plan[] = [
  {
    key: "partenaire",
    name: "Partenaire",
    priceFcfa: 40000,
    period: "/mois",
    commissionPct: 5,
    highlight: true,
    perks: [
      "Fiche détaillée avec photos, visible par tous les voyageurs",
      "Réservation et commandes payées dans l'app",
      "Restaurants : menu en ligne et commandes transmises avant l'arrivée du bus",
      "Publicité géolocalisée à l'arrivée en ville et événements publiés",
      "5 % de commission plateforme sur les ventes",
    ],
  },
];

export function planFor(kind: "agency" | "partner", key: string): Plan {
  const list = kind === "agency" ? AGENCY_PLANS : PARTNER_PLANS;
  return list.find((plan) => plan.key === key) ?? list[0];
}

/* ------------------------------- queries -------------------------- */

export async function listPartners(kind?: string, city?: string) {
  await ensureSeeded();
  const conditions = [eq(partners.status, "actif")];
  if (kind) conditions.push(eq(partners.kind, kind));
  if (city && city !== "toutes") conditions.push(eq(partners.city, city));
  /* Les images en base64 (bannière, logo) ne partent pas dans la liste : seulement sur la fiche */
  const { coverUrl: _cover, logoUrl: _logo, gallery: _gallery, ...listColumns } = getTableColumns(partners);
  void _cover;
  void _logo;
  void _gallery;
  const rows = await db
    .select(listColumns)
    .from(partners)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(partners.rating), partners.name);
  return rows;
}

export async function listEvents(city?: string, kind?: string) {
  await ensureSeeded();
  const conditions = [gte(events.startsAt, new Date(Date.now() - 7 * 86400000))];
  if (city && city !== "toutes") conditions.push(eq(events.city, city));
  if (kind && kind !== "tous") conditions.push(eq(events.kind, kind));
  const rows = await db
    .select({
      event: events,
      partnerName: partners.name,
      partnerKind: partners.kind,
      agencyName: agencies.name,
      agencyColor: agencies.color,
      agencyInitials: agencies.initials,
    })
    .from(events)
    .leftJoin(partners, eq(events.partnerId, partners.id))
    .leftJoin(agencies, eq(events.agencyId, agencies.id))
    .where(and(...conditions))
    .orderBy(events.startsAt);
  return rows;
}

export async function partnerOrders(userId: number) {
  await ensureSeeded();
  return db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt)).limit(40);
}

export async function agencySubscriptions(agencyId: number) {
  await ensureSeeded();
  return db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.ownerKind, "agency"), eq(subscriptions.ownerId, agencyId)))
    .orderBy(desc(subscriptions.startedAt));
}

/* ------------------------------- mutations ------------------------ */

export async function subscribeAgency(input: { agencyId: number; plan: string; method: string; simulateFailure?: boolean }) {
  await ensureSeeded();
  const [agency] = await db.select().from(agencies).where(eq(agencies.id, input.agencyId)).limit(1);
  if (!agency) throw new BookingError("Agence introuvable", 404);
  const plan = planFor("agency", input.plan);
  const transactionRef = refCode("SUB");
  const renewsAt = new Date(Date.now() + 30 * 86400000);

  if (input.simulateFailure) {
    await db.insert(subscriptions).values({
      ownerKind: "agency",
      ownerId: agency.id,
      ownerName: agency.name,
      plan: plan.key,
      amount: plan.priceFcfa,
      status: "echoue",
      method: input.method,
      transactionRef,
      perks: plan.perks,
      renewsAt,
    });
    throw new BookingError(
      `Paiement de l'abonnement ${plan.name} refusé par l'opérateur (réf. ${transactionRef}). Aucun débit, votre plan actuel reste actif.`,
      402,
    );
  }

  const [subscription] = await db
    .insert(subscriptions)
    .values({
      ownerKind: "agency",
      ownerId: agency.id,
      ownerName: agency.name,
      plan: plan.key,
      amount: plan.priceFcfa,
      status: "active",
      method: input.method,
      transactionRef,
      perks: plan.perks,
      renewsAt,
    })
    .returning();

  await db
    .update(agencies)
    .set({
      subscriptionPlan: plan.key,
      subscriptionStatus: "active",
      subscriptionRenewalAt: renewsAt,
      boostLevel: plan.key === "reseau" ? 3 : plan.key === "pro" ? Math.max(1, agency.boostLevel) : agency.boostLevel,
    })
    .where(eq(agencies.id, agency.id));

  if (agency.ownerId) {
    await db.insert(notifications).values({
      userId: agency.ownerId,
      title: `Abonnement ${plan.name} activé`,
      body: `${plan.priceFcfa === 0 ? "Plan gratuit" : `${plan.priceFcfa.toLocaleString("fr-FR")} FCFA/mois`} · prélèvement Mobile Money · renouvellement le ${renewsAt.toLocaleDateString("fr-FR")}. Réf. ${transactionRef}.`,
      kind: "abonnement",
      channel: "SMS + push",
    });
  }

  return { subscription, plan };
}

export async function signupPartner(input: {
  kind: "hotel" | "restaurant";
  name: string;
  city: string;
  address?: string;
  contactName: string;
  contactPhone: string;
  plan: string;
  priceFromFcfa: number;
  method: string;
  userId?: number | null;
  stopServed?: string;
}) {
  await ensureSeeded();
  const plan = planFor("partner", input.plan);
  const existing = await db.select({ id: partners.id }).from(partners).where(eq(partners.name, input.name.trim())).limit(1);
  if (existing.length) throw new BookingError("Un partenaire porte déjà ce nom.", 409);

  const slug = `${input.name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}-${Date.now().toString(36).slice(-4)}`;

  const [partner] = await db
    .insert(partners)
    .values({
      kind: input.kind,
      name: input.name.trim(),
      slug,
      city: input.city,
      address: input.address ?? input.city,
      image: input.kind === "hotel" ? PARTNER_IMAGES.hotelResort : PARTNER_IMAGES.foodGrill,
      blurb:
        input.kind === "hotel"
          ? "Nouveau partenaire hébergement à destination, réservations payées dans l'app."
          : "Nouveau restaurant partenaire sur un arrêt nutrition du réseau.",
      description: "Fiche en cours d'enrichissement par l'équipe AfriVoyage. Coordonnées vérifiées par SMS.",
      rating: 0,
      reviewCount: 0,
      priceFromFcfa: input.priceFromFcfa,
      amenities: input.kind === "hotel" ? ["wifi", "clim", "petitDejeuner", "parking"] : ["restaurant", "toilettes", "eau"],
      commissionPct: plan.commissionPct ?? 15,
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      ownerId: input.userId ?? null,
      capacity: input.kind === "hotel" ? 24 : 60,
      status: "en attente",
      plan: plan.key,
      stopServed: input.stopServed ?? null,
    })
    .returning();

  const transactionRef = refCode("PRT");
  await db.insert(subscriptions).values({
    ownerKind: "partner",
    ownerId: partner.id,
    ownerName: partner.name,
    plan: plan.key,
    amount: plan.priceFcfa,
      status: plan.priceFcfa === 0 ? "active" : "attente",
    method: input.method,
    transactionRef,
    perks: plan.perks,
    renewsAt: new Date(Date.now() + 30 * 86400000),
  });

  return { partner, plan, transactionRef };
}

export async function createOrder(input: {
  userId: number;
  kind: "hotel" | "event" | "meal" | "abonnement" | "offre";
  label: string;
  amount: number;
  quantity?: number;
  partnerId?: number | null;
  eventId?: number | null;
  method: string;
  meta?: Record<string, string | number>;
  commissionPct?: number;
  /* hôtel et restaurant : "en_attente" jusqu'à l'acceptation par l'établissement */
  status?: "confirme" | "en_attente";
}) {
  await ensureSeeded();
  const quantity = Math.max(1, input.quantity ?? 1);
  const total = input.amount * quantity;
  const commission = Math.round((total * (input.commissionPct ?? 15)) / 100);
  const transactionRef = refCode(input.kind === "hotel" ? "HTL" : input.kind === "event" ? "EVT" : "ORD");

  const [order] = await db
    .insert(orders)
    .values({
      ref: refCode("AV"),
      userId: input.userId,
      kind: input.kind,
      partnerId: input.partnerId ?? null,
      eventId: input.eventId ?? null,
      label: input.label,
      amount: total,
      commissionFcfa: commission,
      quantity,
      status: input.status ?? "confirme",
      method: input.method,
      transactionRef,
      meta: input.meta,
    })
    .returning();

  if (input.eventId) {
    await db
      .update(events)
      .set({ seatsSold: sql`${events.seatsSold} + ${quantity}` })
      .where(eq(events.id, input.eventId));
  }

  const pending = (input.status ?? "confirme") === "en_attente";
  await db.insert(notifications).values({
    userId: input.userId,
    title: pending ? "Demande envoyée, en attente de confirmation" : `${input.kind === "event" ? "Billet événement" : "Commande"} confirmé(e)`,
    body: pending
      ? `${input.label} · ${total.toLocaleString("fr-FR")} FCFA (réf. ${order.ref}). L'établissement doit accepter votre demande : vous serez prévenu ici.`
      : `${input.label} · ${quantity} × · ${total.toLocaleString("fr-FR")} FCFA (réf. ${order.ref}).`,
    kind: "partenaire",
    channel: "push",
  });

  return { order, transactionRef, total, commission };
}

export async function publishEvent(input: {
  agencyId?: number | null;
  partnerId?: number | null;
  title: string;
  kind: string;
  city: string;
  venue: string;
  startsAt: Date;
  priceFcfa: number;
  seatsTotal: number;
  description: string;
}) {
  await ensureSeeded();
  const [event] = await db
    .insert(events)
    .values({
      title: input.title,
      kind: input.kind,
      agencyId: input.agencyId,
      partnerId: input.partnerId,
      city: input.city,
      venue: input.venue,
      startsAt: input.startsAt,
      endsAt: new Date(input.startsAt.getTime() + 4 * 3600000),
      priceFcfa: input.priceFcfa,
      seatsTotal: input.seatsTotal,
      description: input.description,
      image: input.kind === "hotel" ? PARTNER_IMAGES.hotelNight : PARTNER_IMAGES.eventConcert,
    })
    .returning();
  return event;
}

export async function partnerCities() {
  await ensureSeeded();
  const rows = await db.selectDistinct({ city: partners.city }).from(partners);
  return rows.map((r) => r.city);
}

export async function networkVolumes() {
  await ensureSeeded();
  const [orderVolume] = await db
    .select({ value: sql<number>`coalesce(sum(${orders.amount}),0)::int`, count: sql<number>`count(*)::int` })
    .from(orders)
    .where(eq(orders.status, "confirme"));
  const [hotelCount] = await db.select({ value: sql<number>`count(*)::int` }).from(partners).where(eq(partners.kind, "hotel"));
  const [restoCount] = await db.select({ value: sql<number>`count(*)::int` }).from(partners).where(eq(partners.kind, "restaurant"));
  const [eventCount] = await db.select({ value: sql<number>`count(*)::int` }).from(events);
  const [subRevenue] = await db
    .select({ value: sql<number>`coalesce(sum(${subscriptions.amount}),0)::int` })
    .from(subscriptions)
    .where(inArray(subscriptions.status, ["active", "en attente de paiement"]));
  return {
    orderVolume: orderVolume.value ?? 0,
    orderCount: orderVolume.count ?? 0,
    hotels: hotelCount.value ?? 0,
    restaurants: restoCount.value ?? 0,
    events: eventCount.value ?? 0,
    subscriptionRevenue: subRevenue.value ?? 0,
  };
}

export async function getPartnerBySlug(slug: string) {
  const [row] = await db.select().from(partners).where(eq(partners.slug, slug)).limit(1);
  return row ?? null;
}

export async function partnerOfOwner(userId: number) {
  const [row] = await db.select().from(partners).where(eq(partners.ownerId, userId)).limit(1);
  return row ?? null;
}
