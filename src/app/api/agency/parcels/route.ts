import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { parcels, trips } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { refCode } from "@/lib/utils";

export const dynamic = "force-dynamic";
const STATUSES = ["depose", "en_route", "arrive", "retire"];

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) return Response.json({ error: "Réservé aux agences connectées." }, { status: 403 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const txt = (k: string, max: number) => (typeof b[k] === "string" ? String(b[k]).trim().slice(0, max) : "");
  try {
    if (b.action === "status") {
      const status = String(b.status);
      if (!STATUSES.includes(status)) return Response.json({ error: "Statut invalide." }, { status: 400 });
      await db.update(parcels).set({ status, updatedAt: new Date() }).where(and(eq(parcels.id, Number(b.id)), eq(parcels.agencyId, user.agencyId)));
      return Response.json({ ok: true });
    }
    const phoneOk = (v: string) => /^\+?[\d\s().-]{8,}$/.test(v) && v.replace(/\D/g, "").length >= 8;
    const senderName = txt("senderName", 120), receiverName = txt("receiverName", 120), description = txt("description", 240);
    const senderPhone = txt("senderPhone", 40), receiverPhone = txt("receiverPhone", 40);
    if (senderName.length < 2 || receiverName.length < 2) return Response.json({ error: "Noms de l'expéditeur et du destinataire obligatoires." }, { status: 400 });
    if (!phoneOk(senderPhone) || !phoneOk(receiverPhone)) return Response.json({ error: "Téléphones invalides (au moins 8 chiffres)." }, { status: 400 });
    if (description.length < 3) return Response.json({ error: "Décrivez le colis." }, { status: 400 });
    const price = Math.max(0, Math.min(1_000_000, Math.round(Number(b.priceFcfa) || 0)));
    let tripId: number | null = null;
    if (b.tripId) {
      const [t] = await db.select({ id: trips.id }).from(trips).where(and(eq(trips.id, Number(b.tripId)), eq(trips.agencyId, user.agencyId))).limit(1);
      tripId = t?.id ?? null;
    }
    const code = refCode("COL");
    await db.insert(parcels).values({ code, agencyId: user.agencyId, tripId, senderName, senderPhone, receiverName, receiverPhone, description, priceFcfa: price });
    return Response.json({ ok: true, code });
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    const code = err.cause?.code ?? err.code ?? "?";
    return Response.json({ error: code === "42P01" ? "La table parcels n'existe pas : exécutez drizzle/0005_parcels.sql dans Supabase." : `Erreur base de données [${code}].` }, { status: 503 });
  }
}
