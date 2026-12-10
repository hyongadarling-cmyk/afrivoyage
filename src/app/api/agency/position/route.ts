import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tripPositions, trips } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) return Response.json({ error: "Réservé aux agences connectées." }, { status: 403 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const tripId = Number(b.tripId);
  const [trip] = await db.select({ id: trips.id }).from(trips).where(and(eq(trips.id, tripId), eq(trips.agencyId, user.agencyId))).limit(1);
  if (!trip) return Response.json({ error: "Trajet introuvable." }, { status: 404 });
  try {
    if (b.stop === true) {
      await db.delete(tripPositions).where(eq(tripPositions.tripId, trip.id));
      return Response.json({ ok: true });
    }
    const lat = Number(b.lat), lng = Number(b.lng), speed = Number(b.speedKmh);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return Response.json({ error: "Position invalide." }, { status: 400 });
    const values = { tripId: trip.id, lat, lng, speedKmh: Number.isFinite(speed) && speed >= 0 && speed < 250 ? speed : null, updatedAt: new Date() };
    await db.insert(tripPositions).values(values).onConflictDoUpdate({ target: tripPositions.tripId, set: values });
    return Response.json({ ok: true });
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    const code = err.cause?.code ?? err.code ?? "?";
    return Response.json({ error: code === "42P01" ? "La table trip_positions n'existe pas : exécutez drizzle/0006_trip_positions.sql dans Supabase." : `Erreur base de données [${code}].` }, { status: 503 });
  }
}
