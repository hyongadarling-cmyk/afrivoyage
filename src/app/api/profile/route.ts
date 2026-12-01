import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { refCode } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Authentification requise." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const patch: Partial<typeof users.$inferInsert> = {};
  if (typeof body.seatPreference === "string") patch.seatPreference = body.seatPreference;
  if (typeof body.language === "string") patch.language = body.language === "en" ? "en" : "fr";
  if (typeof body.favoriteAgency === "string") patch.favoriteAgency = body.favoriteAgency.slice(0, 140) || null;
  if (typeof body.trustedContactName === "string") patch.trustedContactName = body.trustedContactName.slice(0, 140);
  if (typeof body.trustedContactPhone === "string") patch.trustedContactPhone = body.trustedContactPhone.slice(0, 40);
  if (typeof body.phone === "string" && body.phone.trim()) patch.phone = body.phone.trim();
  if (typeof body.name === "string" && body.name.trim().length > 1) patch.name = body.name.trim();

  if (body.action === "selfie") {
    patch.selfieRef = refCode("SLF");
  }
  if (body.action === "subscribe") {
    patch.frequentMember = true;
  }
  if (body.action === "unsubscribe") {
    patch.frequentMember = false;
  }

  await db.update(users).set(patch).where(eq(users.id, user.id));

  if (body.action === "subscribe") {
    await db.insert(notifications).values({
      userId: user.id,
      title: "Abonnement Voyageur fréquent activé ⭐",
      body: "−10 % automatiques sur tous vos billets et accès aux zones premium 24 h avant l'ouverture au grand public. 2 500 FCFA prélevés sur votre Mobile Money chaque mois.",
      kind: "abonnement",
      channel: "SMS + push",
    });
  }
  if (body.action === "selfie") {
    await db.insert(notifications).values({
      userId: user.id,
      title: "Selfie de contrôle enregistré",
      body: `Référence ${patch.selfieRef}. Il sera affiché au chauffeur lors du scan de votre QR code à l'embarquement.`,
      kind: "securite",
    });
  }

  const [updated] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  return Response.json({
    ok: true,
    user: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      seatPreference: updated.seatPreference,
      language: updated.language,
      favoriteAgency: updated.favoriteAgency,
      trustedContactName: updated.trustedContactName,
      trustedContactPhone: updated.trustedContactPhone,
      frequentMember: updated.frequentMember,
      selfieRef: updated.selfieRef,
      loyaltyPoints: updated.loyaltyPoints,
      tripsCount: updated.tripsCount,
    },
  });
}
