import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { agencies, agencyProfiles, branches } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) return Response.json({ error: "Réservé aux agences connectées." }, { status: 403 });
  const b = (await request.json().catch(() => ({}))) as { lat?: unknown; lng?: unknown };
  const lat = Number(b.lat), lng = Number(b.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 1 || lat > 14 || lng < 8 || lng > 17) return Response.json({ error: "Position hors du Cameroun ou invalide." }, { status: 400 });
  const [agency] = await db.select().from(agencies).where(eq(agencies.id, user.agencyId)).limit(1);
  if (!agency) return Response.json({ error: "Agence introuvable." }, { status: 404 });
  if (!agency.city) return Response.json({ error: "Renseignez d'abord la ville de l'agence dans la fiche, puis enregistrez-la." }, { status: 400 });
  const [profile] = await db.select({ address: agencyProfiles.address, phone: agencyProfiles.phone }).from(agencyProfiles).where(eq(agencyProfiles.agencyId, agency.id)).limit(1).catch(() => []);
  const [existing] = await db.select({ id: branches.id }).from(branches).where(and(eq(branches.agencyId, agency.id), eq(branches.zone, "Siège"))).limit(1);
  if (existing) {
    await db.update(branches).set({ lat, lng, city: agency.city }).where(eq(branches.id, existing.id));
  } else {
    const [any] = await db.select({ id: branches.id }).from(branches).where(eq(branches.agencyId, agency.id)).limit(1);
    await db.insert(branches).values({ agencyId: agency.id, name: `${agency.name} · Siège`, city: agency.city, zone: "Siège", kind: "gare", address: profile?.address ?? null, phone: profile?.phone ?? null, lat, lng, isMain: !any });
  }
  return Response.json({ ok: true, message: "Position de l'agence enregistrée. Elle apparaît sur votre fiche publique." });
}
