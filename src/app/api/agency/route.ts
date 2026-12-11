import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { agencies, blacklist, branches, neighborhoods, safetyEvents } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { BookingError, createAgencyTrip, validateTicket } from "@/lib/booking";
import { agencyConsole, policeManifest } from "@/lib/data";
import { agencyBalance, agencyPayouts } from "@/lib/settlement";
import {
  boardingManifest,
  boardingTrips,
  counterSalesFor,
  createRecurringTrips,
  delayTrip,
  freeSeatsOfTrip,
  importTrips,
  releaseCounterSale,
  sellAtCounter,
  type ImportRow,
} from "@/lib/agency-tools";
import { agencySubscriptions, subscribeAgency } from "@/lib/subscriptions";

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
  const tool = url.searchParams.get("tool");
  try {
    if (tool === "settlement") return Response.json({ balance: await agencyBalance(user.agencyId), payouts: await agencyPayouts(user.agencyId) });
    if (tool === "hoods") {
      const city = url.searchParams.get("city") ?? "";
      const rows = await db.select({ name: neighborhoods.name }).from(neighborhoods).where(eq(neighborhoods.city, city)).orderBy(asc(neighborhoods.name));
      return Response.json({ hoods: rows.map((r) => r.name) });
    }
    if (tool === "boarding-trips") return Response.json({ trips: await boardingTrips(user.agencyId) });
    if (tool === "manifest") return Response.json(await boardingManifest(user.agencyId, Number(url.searchParams.get("tripId"))));
    if (tool === "free-seats") return Response.json({ seats: await freeSeatsOfTrip(user.agencyId, Number(url.searchParams.get("tripId"))) });
    if (tool === "counter-sales") return Response.json({ sales: await counterSalesFor(user.agencyId) });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "Erreur inattendue." }, { status: 500 });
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

    if (action === "create-recurring") {
      const result = await createRecurringTrips({
        agencyId: user.agencyId,
        vehicleId: Number(body.vehicleId),
        originCityId: Number(body.originCityId),
        destCityId: Number(body.destCityId),
        time: String(body.time ?? ""),
        durationMin: Number(body.durationMin),
        priceFcfa: Number(body.priceFcfa),
        distanceKm: body.distanceKm ? Number(body.distanceKm) : undefined,
        days: Array.isArray(body.days) ? body.days.map(Number).filter((d) => d >= 0 && d <= 6) : [],
        fromDate: String(body.fromDate ?? ""),
        weeks: Number(body.weeks ?? 4),
      });
      return Response.json({ ok: true, ...result, message: `${result.created} départ(s) créé(s)${result.skipped.length ? `, ${result.skipped.length} ignoré(s)` : ""}.` });
    }

    if (action === "import-trips") {
      const rows = Array.isArray(body.rows) ? (body.rows as ImportRow[]) : [];
      const result = await importTrips(user.agencyId, rows);
      return Response.json({ ok: true, ...result, message: `${result.created} départ(s) importé(s).` });
    }

    if (action === "counter-sale") {
      const sales = await sellAtCounter({
        agencyId: user.agencyId,
        userId: user.id,
        tripId: Number(body.tripId),
        seatLabels: Array.isArray(body.seatLabels) ? body.seatLabels.map(String) : [],
        passengerName: String(body.passengerName ?? ""),
        passengerPhone: body.passengerPhone ? String(body.passengerPhone) : undefined,
      });
      return Response.json({ ok: true, sales, message: `${sales.length} siège(s) vendu(s) au guichet et bloqué(s) dans l'application.` });
    }

    if (action === "counter-release") {
      await releaseCounterSale(user.agencyId, Number(body.saleId));
      return Response.json({ ok: true, message: "Vente annulée : le siège est de nouveau libre." });
    }

    if (action === "delay-trip") {
      const result = await delayTrip({ agencyId: user.agencyId, tripId: Number(body.tripId), minutes: Number(body.minutes), reason: body.reason ? String(body.reason) : undefined });
      return Response.json({ ok: true, ...result, message: `Retard enregistré, ${result.notified} voyageur(s) prévenu(s).` });
    }

    if (action === "sync-checkins") {
      const items = Array.isArray(body.items) ? (body.items as Array<{ code?: string; at?: string }>).slice(0, 200) : [];
      const results: Array<{ code: string; ok: boolean; message?: string }> = [];
      for (const item of items) {
        const code = String(item.code ?? "");
        try {
          await validateTicket(code, user.agencyId, item.at ? new Date(item.at) : undefined);
          results.push({ code, ok: true });
        } catch (error) {
          results.push({ code, ok: false, message: error instanceof BookingError ? error.message : "Erreur" });
        }
      }
      return Response.json({ ok: true, results });
    }

    if (action === "submit-documents") {
      const license = String(body.licenseNumber ?? "").trim().slice(0, 80);
      const regs = String(body.busRegistrations ?? "").trim().slice(0, 1500);
      const docs = String(body.documentsUrl ?? "").trim().slice(0, 500);
      if (license.length < 3 || regs.length < 3) return Response.json({ error: "Numéro de licence et immatriculations des bus obligatoires." }, { status: 400 });
      const [current] = await db.select({ status: agencies.verificationStatus }).from(agencies).where(eq(agencies.id, user.agencyId)).limit(1);
      if (current?.status === "verifie") return Response.json({ error: "Votre agence est déjà vérifiée." }, { status: 409 });
      await db.update(agencies).set({ licenseNumber: license, busRegistrations: regs, documentsUrl: docs || null, verificationStatus: "en_attente", verificationNote: null }).where(eq(agencies.id, user.agencyId));
      return Response.json({ ok: true, message: "Documents envoyés. L'équipe AfriVoyage vérifie votre dossier avant de publier vos départs." });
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
      if (zone.length > 120) return Response.json({ error: "Nom de quartier trop long." }, { status: 400 });
      /* Un quartier nouveau rejoint la liste de la ville pour les autres agences */
      const known = await db.select({ name: neighborhoods.name }).from(neighborhoods).where(eq(neighborhoods.city, city));
      if (!known.some((k) => k.name.toLowerCase() === zone.toLowerCase())) await db.insert(neighborhoods).values({ city, name: zone });
      const [agencyRow] = await db.select().from(agencies).where(eq(agencies.id, user.agencyId)).limit(1);
      const existing = await db
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.agencyId, user.agencyId), eq(branches.city, city), eq(branches.zone, zone)))
        .limit(1);
      if (existing.length) return Response.json({ error: `Un guichet existe déjà à ${zone} (${city}).` }, { status: 409 });
      const lat = Number(body.lat), lng = Number(body.lng);
      const validLat = Number.isFinite(lat) && Number.isFinite(lng) && lat >= 1 && lat <= 14 && lng >= 8 && lng <= 17;
      const [anyBranch] = await db.select({ id: branches.id }).from(branches).where(eq(branches.agencyId, user.agencyId)).limit(1);
      const wantMain = body.isMain === true || !anyBranch;
      if (wantMain) await db.update(branches).set({ isMain: false }).where(eq(branches.agencyId, user.agencyId));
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
          lat: validLat ? lat : null,
          lng: validLat ? lng : null,
          isMain: wantMain,
        })
        .returning();
      return Response.json({
        ok: true,
        branch: created,
        message: `Guichet « ${created.name} » ouvert : il devient un point d'embarquement sélectionnable pour vos départs.`,
      });
    }

    if (action === "set-main") {
      const [target] = await db.select({ id: branches.id }).from(branches).where(and(eq(branches.id, Number(body.branchId)), eq(branches.agencyId, user.agencyId))).limit(1);
      if (!target) return Response.json({ error: "Guichet introuvable." }, { status: 404 });
      await db.update(branches).set({ isMain: false }).where(eq(branches.agencyId, user.agencyId));
      await db.update(branches).set({ isMain: true }).where(eq(branches.id, target.id));
      return Response.json({ ok: true, message: "Agence mère mise à jour : les autres points deviennent des sous-agences." });
    }

    if (action === "set-position") {
      const lat = Number(body.lat), lng = Number(body.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 1 || lat > 14 || lng < 8 || lng > 17) return Response.json({ error: "Position hors du Cameroun ou invalide." }, { status: 400 });
      const done = await db.update(branches).set({ lat, lng }).where(and(eq(branches.id, Number(body.branchId)), eq(branches.agencyId, user.agencyId))).returning({ id: branches.id });
      if (!done.length) return Response.json({ error: "Guichet introuvable." }, { status: 404 });
      return Response.json({ ok: true, message: "Position GPS enregistrée : le point apparaît sur la carte." });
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
