import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { agencies, notifications, subscriptions } from "@/db/schema";
import { BookingError } from "@/lib/booking";
import { refCode } from "@/lib/utils";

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

export function planFor(key: string): Plan {
  return AGENCY_PLANS.find((plan) => plan.key === key) ?? AGENCY_PLANS[0];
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
  const plan = planFor(input.plan);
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
