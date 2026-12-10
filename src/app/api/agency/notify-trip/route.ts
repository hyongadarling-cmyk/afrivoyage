import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bookings, notifications, trips } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) return Response.json({ error: "Réservé aux agences connectées." }, { status: 403 });
  const b = (await request.json().catch(() => ({}))) as { tripId?: unknown; message?: unknown };
  const message = typeof b.message === "string" ? b.message.trim().slice(0, 300) : "";
  if (message.length < 5) return Response.json({ error: "Écrivez un message d'au moins 5 caractères." }, { status: 400 });
  const [trip] = await db.select({ id: trips.id }).from(trips).where(and(eq(trips.id, Number(b.tripId)), eq(trips.agencyId, user.agencyId))).limit(1);
  if (!trip) return Response.json({ error: "Trajet introuvable." }, { status: 404 });
  const rows = await db.select({ userId: bookings.userId }).from(bookings).where(and(eq(bookings.tripId, trip.id), inArray(bookings.status, ["confirmed", "pending"])));
  const ids = [...new Set(rows.map((r) => r.userId))];
  if (!ids.length) return Response.json({ error: "Aucun passager sur ce départ." }, { status: 404 });
  await db.insert(notifications).values(ids.map((userId) => ({ userId, title: "Message de votre agence", body: message, kind: "trip", channel: "push" })));
  return Response.json({ ok: true, count: ids.length });
}
