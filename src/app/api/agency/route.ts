import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { agencies, blacklist, branches, safetyEvents } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { BookingError, createAgencyTrip, validateTicket } from "@/lib/booking";
import { agencyConsole, policeManifest } from "@/lib/data";
import { agencySubscriptions, publishEvent, subscribeAgency } from "@/lib/partners";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const plate = url.searchParams.get("plate");
  if (plate) {
    /* Fiche numérique forces de l'ordre : accessible sans compte, tracée dans les journaux */
    const manifest = await policeManifest(plate);
    if (!manifest) return Response.json({ error: `Aucun bus enregistré sous la plaque ${plate}.` }, { status: 404 });
    return Response.json({ manifest });
  }

  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) {
    return Response.json({ error: "Compte agence requis." }, { status: 401 });
  }
  const [data, subs] = await Promise.all([agencyConsole(user.agencyId), agencySubscriptions(user.agencyId)]);
  if (!data) return Response.json({ error: "Agence introuvable." }, { status: 404 });
  return Response.json({ ...data, subscriptions: subs });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) {
    return Response.json({ error: "Compte agence requis." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "validate");

  try {
    if (action === "validate") {
      const code = String(body.code ?? "");
      if (!code) return Response.json({ error: "Scannez ou saisissez le code du billet." }, { status: 400 });
      const result = await validateTicket(code, user.agencyId);
      return Response.json({ ok: true, ...result });
    }

    if (action === "create-trip") {
      const result = await createAgencyTrip({
        agencyId: user.agencyId,
        vehicleId: Number(body.vehicleId),
        originCityId: Number(body.originCityId),
        destCityId: Number(body.destCityId),
        departAt: new Date(String(body.departAt)),
        arriveAt: new Date(String(body.arriveAt)),
        priceFcfa: Number(body.priceFcfa),
        distanceKm: body.distanceKm ? Number(body.distanceKm) : undefined,
      });
      return Response.json({ ok: true, ...result });
    }

    if (action === "subscribe") {
      const result = await subscribeAgency({
        agencyId: user.agencyId,
        plan: String(body.plan ?? "pro"),
        method: String(body.method ?? "mtn"),
        simulateFailure: body.simulateFailure === true,
      });
      return Response.json({
        ok: true,
        subscription: result.subscription,
        plan: result.plan,
        message: `Abonnement ${result.plan.name} activé : boost recherche et avantages mis à jour immédiatement.`,
      });
    }

    if (action === "publish-event") {
      const title = String(body.title ?? "").trim();
      if (title.length < 4) return Response.json({ error: "Titre d'événement trop court." }, { status: 400 });
      const startsAt = new Date(String(body.startsAt ?? new Date(Date.now() + 7 * 86400000).toISOString()));
      if (Number.isNaN(startsAt.getTime())) return Response.json({ error: "Date d'événement invalide." }, { status: 400 });
      const event = await publishEvent({
        agencyId: user.agencyId,
        title,
        kind: String(body.kind ?? "agence"),
        city: String(body.city ?? "Douala"),
        venue: String(body.venue ?? "Gare principale"),
        startsAt,
        priceFcfa: Number(body.priceFcfa ?? 0),
        seatsTotal: Number(body.seatsTotal ?? 50),
        description: String(body.description ?? "Événement organisé par l'agence partenaire AfriVoyage."),
      });
      return Response.json({ ok: true, event, message: `Événement « ${event.title} » publié sur la page Événements.` });
    }

    if (action === "blacklist") {
      const passengerName = String(body.passengerName ?? "").trim();
      const passengerPhone = String(body.passengerPhone ?? "").trim();
      const reason = String(body.reason ?? "").trim();
      if (!passengerName || !reason) {
        return Response.json({ error: "Nom et motif obligatoires." }, { status: 400 });
      }
      await db.insert(blacklist).values({
        agencyId: user.agencyId,
        passengerName,
        passengerPhone,
        reason,
        shared: true,
      });
      return Response.json({ ok: true });
    }

    if (action === "add-branch") {
      const city = String(body.city ?? "").trim();
      const zone = String(body.zone ?? "").trim();
      if (!city || !zone) return Response.json({ error: "Ville et zone (quartier) obligatoires." }, { status: 400 });
      const [agencyRow] = await db.select().from(agencies).where(eq(agencies.id, user.agencyId)).limit(1);
      const existing = await db
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.agencyId, user.agencyId), eq(branches.city, city), eq(branches.zone, zone)))
        .limit(1);
      if (existing.length) return Response.json({ error: `Un guichet existe déjà à ${zone} (${city}).` }, { status: 409 });
      const [created] = await db
        .insert(branches)
        .values({
          agencyId: user.agencyId,
          name: `${agencyRow?.name ?? "Agence"} — ${zone}`,
          city,
          zone,
          kind: String(body.kind ?? "guichet"),
          address: String(body.address ?? `${zone}, ${city}`),
          phone: String(body.phone ?? ""),
          hours: String(body.hours ?? "05:00 – 21:00"),
          counters: Number(body.counters ?? 2),
          lat: body.lat ? Number(body.lat) : null,
          lng: body.lng ? Number(body.lng) : null,
        })
        .returning();
      return Response.json({
        ok: true,
        branch: created,
        message: `Guichet « ${created.name} » ouvert : il devient un point d'embarquement sélectionnable pour vos départs.`,
      });
    }

    if (action === "resolve-alert") {
      await db.update(safetyEvents).set({ resolved: true }).where(eq(safetyEvents.id, Number(body.alertId)));
      return Response.json({ ok: true });
    }

    return Response.json({ error: "Action inconnue." }, { status: 400 });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "Erreur inattendue." }, { status: 500 });
  }
}
