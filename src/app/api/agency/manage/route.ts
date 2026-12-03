import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { agencies, bookings, trips, vehicles } from "@/db/schema";
import { cancelTripByAgency } from "@/lib/agency-tools";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const num = (v: unknown, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) return fail("Compte agence requis.", 401);
  const agencyId = user.agencyId;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "");

  if (action === "update-profile") {
    const name = text(body.name, 160);
    if (name.length < 2) return fail("Le nom de l'agence est trop court.");
    const color = String(body.color ?? "");
    const set: Record<string, unknown> = {
      name,
      tagline: text(body.tagline, 220) || null,
      description: text(body.description, 2000) || null,
      city: text(body.city, 90) || null,
    };
    if (/^#[0-9a-fA-F]{6}$/.test(color)) set.color = color;
    const initials = text(body.initials, 4).toUpperCase();
    if (initials.length >= 1) set.initials = initials;
    await db.update(agencies).set(set).where(eq(agencies.id, agencyId));
    return Response.json({ ok: true, message: "Informations de l'agence enregistrées." });
  }

  if (action === "add-vehicle" || action === "update-vehicle") {
    const label = text(body.label, 120);
    const plate = text(body.plate, 24).toUpperCase();
    const capacity = num(body.capacity, 8, 80);
    const columns = num(body.columns, 2, 5);
    if (label.length < 2 || plate.length < 3) return fail("Indiquez le nom du bus et sa plaque.");
    if (capacity === null || columns === null) return fail("Places (8 à 80) et colonnes (2 à 5) invalides.");
    const values = {
      label,
      plate,
      capacity,
      columns,
      category: text(body.category, 24) || "VIP",
      driverName: text(body.driverName, 140) || null,
    };
    const phone = body.driverPhone === undefined ? undefined : text(body.driverPhone, 40) || null;
    if (action === "add-vehicle") {
      await db.insert(vehicles).values({ agencyId, ...values, driverPhone: phone ?? null, amenities: ["Climatisation"] });
      return Response.json({ ok: true, message: "Bus ajouté. Il est disponible pour vos prochains trajets." });
    }
    const id = num(body.id, 1, 1e9);
    if (id === null) return fail("Bus introuvable.", 404);
    const updated = await db
      .update(vehicles)
      .set(phone === undefined ? values : { ...values, driverPhone: phone })
      .where(and(eq(vehicles.id, id), eq(vehicles.agencyId, agencyId)))
      .returning({ id: vehicles.id });
    if (!updated.length) return fail("Ce bus n'appartient pas à votre agence.", 403);
    return Response.json({ ok: true, message: "Bus mis à jour. Les nouvelles places s'appliquent aux trajets que vous créerez ensuite." });
  }

  if (action === "update-trip") {
    const id = num(body.id, 1, 1e9);
    if (id === null) return fail("Trajet introuvable.", 404);
    const [trip] = await db.select().from(trips).where(and(eq(trips.id, id), eq(trips.agencyId, agencyId))).limit(1);
    if (!trip) return fail("Ce trajet n'appartient pas à votre agence.", 403);
    if (body.cancel === true) {
      try {
        const { refunded } = await cancelTripByAgency(agencyId, id, typeof body.reason === "string" ? body.reason : undefined);
        return Response.json({ ok: true, message: refunded ? `Départ annulé : ${refunded} voyageur(s) remboursé(s) et prévenu(s).` : "Départ annulé." });
      } catch (error) {
        return fail(error instanceof Error ? error.message : "Annulation impossible.", 409);
      }
    }
    const price = num(body.priceFcfa, 500, 500000);
    if (price === null) return fail("Prix invalide (entre 500 et 500 000 FCFA).");
    await db.update(trips).set({ priceFcfa: price }).where(eq(trips.id, id));
    return Response.json({ ok: true, message: "Prix mis à jour." });
  }

  return fail("Action inconnue.");
}
