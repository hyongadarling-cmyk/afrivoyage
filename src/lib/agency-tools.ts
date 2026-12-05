import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { bookings, cities, counterSales, seats, tickets, trips, users, vehicles } from "@/db/schema";
import { BookingError, createAgencyTrip } from "@/lib/booking";
import { notifyUser } from "@/lib/notify";
import { WAT_OFFSET_MS, fmtTime } from "@/lib/utils";

const MAX_BATCH = 40;
const DAY_MS = 86400000;

const norm = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/* "2026-12-05" + "07:30" (heure du Cameroun) -> instant UTC */
export function watToDate(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) return null;
  const ms = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2])) - WAT_OFFSET_MS;
  const result = new Date(ms);
  return Number.isNaN(result.getTime()) ? null : result;
}

type Slot = { vehicleId: number; originCityId: number; destCityId: number; departAt: Date; durationMin: number; priceFcfa: number; distanceKm?: number };

async function scheduleSlots(agencyId: number, slots: Slot[]) {
  const created: Date[] = [];
  const skipped: string[] = [];
  for (const slot of slots) {
    const existing = await db
      .select({ id: trips.id })
      .from(trips)
      .where(and(eq(trips.vehicleId, slot.vehicleId), eq(trips.departAt, slot.departAt), sql`${trips.status} <> 'cancelled'`))
      .limit(1);
    if (existing.length) {
      skipped.push(`${slot.departAt.toISOString()} : ce bus a déjà un départ à cette heure`);
      continue;
    }
    try {
      await createAgencyTrip({
        agencyId,
        vehicleId: slot.vehicleId,
        originCityId: slot.originCityId,
        destCityId: slot.destCityId,
        departAt: slot.departAt,
        arriveAt: new Date(slot.departAt.getTime() + slot.durationMin * 60000),
        priceFcfa: slot.priceFcfa,
        distanceKm: slot.distanceKm,
      });
      created.push(slot.departAt);
    } catch (error) {
      skipped.push(error instanceof BookingError ? error.message : "Départ non créé");
    }
  }
  return { created: created.length, skipped };
}

/* « Tous les jours à 7 h » : départs récurrents sur plusieurs semaines */
export async function createRecurringTrips(input: {
  agencyId: number;
  vehicleId: number;
  originCityId: number;
  destCityId: number;
  time: string;
  durationMin: number;
  priceFcfa: number;
  distanceKm?: number;
  days: number[];
  fromDate: string;
  weeks: number;
}) {
  const first = watToDate(input.fromDate, input.time);
  if (!first) throw new BookingError("Date ou heure invalide.");
  if (!input.days.length) throw new BookingError("Choisissez au moins un jour de la semaine.");
  if (input.originCityId === input.destCityId) throw new BookingError("L'origine et la destination doivent être différentes.");
  const weeks = Math.max(1, Math.min(8, Math.round(input.weeks)));
  const slots: Slot[] = [];
  for (let i = 0; i < weeks * 7; i += 1) {
    const departAt = new Date(first.getTime() + i * DAY_MS);
    const weekday = new Date(departAt.getTime() + WAT_OFFSET_MS).getUTCDay();
    if (!input.days.includes(weekday) || departAt.getTime() < Date.now()) continue;
    slots.push({ ...input, departAt });
  }
  if (!slots.length) throw new BookingError("Aucun départ à créer avec ces jours et cette période.");
  if (slots.length > MAX_BATCH) throw new BookingError(`${slots.length} départs demandés : maximum ${MAX_BATCH} à la fois. Réduisez le nombre de semaines.`);
  return scheduleSlots(input.agencyId, slots);
}

export type ImportRow = { origin?: string; destination?: string; date?: string; time?: string; durationMin?: number; priceFcfa?: number; plate?: string };

/* Import de départs (CSV exporté depuis Excel) : un rapport ligne par ligne est renvoyé. */
export async function importTrips(agencyId: number, rows: ImportRow[]) {
  if (!rows.length) throw new BookingError("Le fichier ne contient aucune ligne.");
  if (rows.length > MAX_BATCH) throw new BookingError(`Maximum ${MAX_BATCH} lignes par import (${rows.length} reçues). Découpez le fichier.`);
  const [cityRows, fleet] = await Promise.all([
    db.select({ id: cities.id, name: cities.name }).from(cities),
    db.select().from(vehicles).where(eq(vehicles.agencyId, agencyId)),
  ]);
  if (!fleet.length) throw new BookingError("Ajoutez d'abord un bus dans l'onglet Paramètres.");
  const findCity = (name: string) => cityRows.find((c) => norm(c.name) === norm(name));

  const slots: Slot[] = [];
  const report: Array<{ line: number; ok: boolean; message: string }> = [];
  rows.forEach((row, index) => {
    const line = index + 2;
    const origin = findCity(String(row.origin ?? ""));
    const dest = findCity(String(row.destination ?? ""));
    const departAt = watToDate(String(row.date ?? ""), String(row.time ?? ""));
    const price = Math.round(Number(row.priceFcfa));
    const duration = Math.round(Number(row.durationMin));
    const plate = norm(String(row.plate ?? "")).replace(/\s+/g, "");
    const vehicle = plate ? fleet.find((v) => norm(v.plate).replace(/\s+/g, "") === plate) : fleet.length === 1 ? fleet[0] : undefined;
    const problem = !origin
      ? `ville de départ inconnue « ${row.origin ?? ""} »`
      : !dest
        ? `ville d'arrivée inconnue « ${row.destination ?? ""} »`
        : origin.id === dest.id
          ? "départ et arrivée identiques"
          : !departAt
            ? "date (AAAA-MM-JJ) ou heure (HH:MM) invalide"
            : !(price >= 500 && price <= 500000)
              ? "prix invalide"
              : !(duration >= 20 && duration <= 2000)
                ? "durée invalide (en minutes)"
                : !vehicle
                  ? `bus introuvable (plaque « ${row.plate ?? ""} »)`
                  : null;
    if (problem || !origin || !dest || !departAt || !vehicle) {
      report.push({ line, ok: false, message: problem ?? "ligne invalide" });
      return;
    }
    slots.push({ vehicleId: vehicle.id, originCityId: origin.id, destCityId: dest.id, departAt, durationMin: duration, priceFcfa: price });
    report.push({ line, ok: true, message: `${origin.name} → ${dest.name}` });
  });

  const result = slots.length ? await scheduleSlots(agencyId, slots) : { created: 0, skipped: [] as string[] };
  return { created: result.created, report, skipped: result.skipped };
}

/* ------------------------- vente au guichet ------------------------ */

export async function sellAtCounter(input: { agencyId: number; userId: number; tripId: number; seatLabels: string[]; passengerName: string; passengerPhone?: string }) {
  const labels = [...new Set(input.seatLabels.map((l) => l.trim().toUpperCase()).filter(Boolean))];
  if (!labels.length) throw new BookingError("Choisissez au moins un siège.");
  if (labels.length > 8) throw new BookingError("8 sièges maximum par vente.");
  const name = input.passengerName.trim();
  if (name.length < 2) throw new BookingError("Nom du passager obligatoire.");

  return db.transaction(async (tx) => {
    const [trip] = await tx.select().from(trips).where(and(eq(trips.id, input.tripId), eq(trips.agencyId, input.agencyId))).limit(1);
    if (!trip) throw new BookingError("Ce départ n'appartient pas à votre agence.", 403);
    if (trip.status !== "scheduled") throw new BookingError("Ce départ n'est plus ouvert à la vente.", 409);
    if (trip.departAt.getTime() < Date.now() - 30 * 60000) throw new BookingError("Ce départ est déjà parti.", 409);
    /* Verrou de ligne : deux guichets (ou un guichet et l'app) ne peuvent pas prendre le même siège */
    const rows = await tx.select().from(seats).where(and(eq(seats.tripId, trip.id), inArray(seats.label, labels))).for("update");
    if (rows.length !== labels.length) throw new BookingError("Un siège choisi n'existe pas sur ce bus.", 404);
    const taken = rows.filter((r) => r.status !== "free");
    if (taken.length) throw new BookingError(`Siège(s) déjà pris : ${taken.map((t) => t.label).join(", ")}.`, 409);
    await tx.update(seats).set({ status: "counter", bookingId: null }).where(and(eq(seats.tripId, trip.id), inArray(seats.label, labels)));
    const sales = await tx
      .insert(counterSales)
      .values(labels.map((label) => ({ tripId: trip.id, agencyId: input.agencyId, seatLabel: label, passengerName: name, passengerPhone: input.passengerPhone?.trim() || null, priceFcfa: trip.priceFcfa, soldBy: input.userId })))
      .returning();
    return sales;
  });
}

export async function releaseCounterSale(agencyId: number, saleId: number) {
  const [sale] = await db.select().from(counterSales).where(and(eq(counterSales.id, saleId), eq(counterSales.agencyId, agencyId))).limit(1);
  if (!sale) throw new BookingError("Vente introuvable.", 404);
  if (sale.status !== "sold") throw new BookingError("Cette vente est déjà annulée.", 409);
  await db.update(counterSales).set({ status: "released" }).where(eq(counterSales.id, sale.id));
  await db.update(seats).set({ status: "free" }).where(and(eq(seats.tripId, sale.tripId), eq(seats.label, sale.seatLabel), eq(seats.status, "counter")));
}

export async function counterSalesFor(agencyId: number) {
  return db
    .select({ sale: counterSales, departAt: trips.departAt })
    .from(counterSales)
    .innerJoin(trips, eq(counterSales.tripId, trips.id))
    .where(and(eq(counterSales.agencyId, agencyId), gte(trips.departAt, new Date(Date.now() - DAY_MS)), eq(counterSales.status, "sold")))
    .orderBy(asc(trips.departAt), asc(counterSales.seatLabel))
    .limit(200);
}

/* Sièges libres d'un départ de l'agence (pour le guichet) */
export async function freeSeatsOfTrip(agencyId: number, tripId: number) {
  const [trip] = await db.select({ id: trips.id }).from(trips).where(and(eq(trips.id, tripId), eq(trips.agencyId, agencyId))).limit(1);
  if (!trip) throw new BookingError("Départ introuvable.", 404);
  return db.select({ label: seats.label, status: seats.status, row: seats.row, col: seats.col }).from(seats).where(eq(seats.tripId, tripId)).orderBy(asc(seats.row), asc(seats.col));
}

/* ------------------------- embarquement ---------------------------- */

export async function boardingTrips(agencyId: number) {
  const rows = await db
    .select({ id: trips.id, departAt: trips.departAt, origin: cities.name, destination: sql<string>`dest_city.name`, plate: vehicles.plate })
    .from(trips)
    .innerJoin(cities, eq(trips.originCityId, cities.id))
    .innerJoin(sql`cities as dest_city`, eq(trips.destCityId, sql`dest_city.id`))
    .innerJoin(vehicles, eq(trips.vehicleId, vehicles.id))
    .where(and(eq(trips.agencyId, agencyId), eq(trips.status, "scheduled"), gte(trips.departAt, new Date(Date.now() - 6 * 3600000)), sql`${trips.departAt} < now() + interval '2 days'`))
    .orderBy(asc(trips.departAt))
    .limit(30);
  return rows;
}

/* Liste complète téléchargée sur le téléphone du contrôleur : le scan marche ensuite sans réseau. */
export async function boardingManifest(agencyId: number, tripId: number) {
  const [trip] = await db.select({ id: trips.id }).from(trips).where(and(eq(trips.id, tripId), eq(trips.agencyId, agencyId))).limit(1);
  if (!trip) throw new BookingError("Départ introuvable.", 404);
  const app = await db
    .select({ code: tickets.code, name: tickets.passengerName, seat: tickets.seatLabel, status: tickets.status, bookingStatus: bookings.status, branch: sql<string | null>`(select zone from branches where branches.id = ${bookings.boardingBranchId})` })
    .from(tickets)
    .innerJoin(bookings, eq(tickets.bookingId, bookings.id))
    .where(and(eq(tickets.tripId, tripId), inArray(bookings.status, ["confirmed", "completed"])));
  const counter = await db
    .select({ name: counterSales.passengerName, seat: counterSales.seatLabel })
    .from(counterSales)
    .where(and(eq(counterSales.tripId, tripId), eq(counterSales.status, "sold")));
  return {
    tripId,
    fetchedAt: new Date().toISOString(),
    passengers: app.filter((p) => p.status !== "cancelled").map((p) => ({ code: p.code, name: p.name, seat: p.seat, checked: p.status === "checked", branch: p.branch })),
    counter,
  };
}

/* ------------------------- retard & rappels ------------------------ */

export async function delayTrip(input: { agencyId: number; tripId: number; minutes: number; reason?: string }) {
  const minutes = Math.round(input.minutes);
  if (!(minutes >= 5 && minutes <= 720)) throw new BookingError("Retard : entre 5 minutes et 12 heures.");
  const [trip] = await db.select().from(trips).where(and(eq(trips.id, input.tripId), eq(trips.agencyId, input.agencyId))).limit(1);
  if (!trip) throw new BookingError("Départ introuvable.", 404);
  if (trip.status !== "scheduled") throw new BookingError("Ce départ n'est plus actif.", 409);
  if (trip.departAt.getTime() < Date.now() - 2 * 3600000) throw new BookingError("Ce départ est déjà parti.", 409);
  const departAt = new Date(trip.departAt.getTime() + minutes * 60000);
  const arriveAt = new Date(trip.arriveAt.getTime() + minutes * 60000);
  await db.update(trips).set({ departAt, arriveAt }).where(eq(trips.id, trip.id));

  const travellers = await db
    .select({ userId: bookings.userId, phone: bookings.passengerPhone, userPhone: users.phone, ref: bookings.ref })
    .from(bookings)
    .innerJoin(users, eq(bookings.userId, users.id))
    .where(and(eq(bookings.tripId, trip.id), eq(bookings.status, "confirmed")));
  const why = input.reason?.trim() ? ` Motif : ${input.reason.trim().slice(0, 120)}.` : "";
  for (const t of travellers) {
    await notifyUser({
      userId: t.userId,
      title: `Départ retardé de ${minutes} min`,
      body: `Nouveau départ à ${fmtTime(departAt)} (réservation ${t.ref}).${why} Votre place et votre billet restent valables.`,
      kind: "retard",
      phone: t.phone ?? t.userPhone,
    });
  }
  return { notified: travellers.length, departAt };
}

/* Rappel automatique : voyageurs dont le départ a lieu dans les 36 prochaines heures */
export async function sendDepartureReminders() {
  const result = await db.execute(sql`
    select b.id, b.user_id, b.ref, b.passenger_phone, u.phone as user_phone, t.depart_at, co.name as origin_name, cd.name as dest_name
    from bookings b
    join trips t on t.id = b.trip_id
    join users u on u.id = b.user_id
    join cities co on co.id = t.origin_city_id
    join cities cd on cd.id = t.dest_city_id
    where b.status = 'confirmed' and t.status = 'scheduled'
      and t.depart_at > now() and t.depart_at < now() + interval '36 hours'
      and not exists (select 1 from notifications n where n.user_id = b.user_id and n.kind = 'rappel-depart' and n.body like '%' || b.ref || '%')
    limit 300`);
  let sent = 0;
  for (const row of result.rows as Array<Record<string, unknown>>) {
    const departAt = new Date(String(row.depart_at));
    await notifyUser({
      userId: Number(row.user_id),
      title: `Rappel : ${row.origin_name} → ${row.dest_name} à ${fmtTime(departAt)}`,
      body: `Réservation ${row.ref}. Présentez-vous 30 minutes avant le départ avec votre QR code.`,
      kind: "rappel-depart",
      phone: (row.passenger_phone as string | null) ?? (row.user_phone as string | null),
    });
    sent += 1;
  }
  return sent;
}

/* Annulation d'un départ par l'agence : tous les voyageurs sont remboursés à 100 % et prévenus. */
export async function cancelTripByAgency(agencyId: number, tripId: number, reason?: string) {
  const [trip] = await db.select().from(trips).where(and(eq(trips.id, tripId), eq(trips.agencyId, agencyId))).limit(1);
  if (!trip) throw new BookingError("Ce départ n'appartient pas à votre agence.", 403);
  if (trip.status === "cancelled") throw new BookingError("Ce départ est déjà annulé.", 409);
  if (trip.departAt.getTime() < Date.now() - 2 * 3600000) throw new BookingError("Ce départ est déjà parti.", 409);

  const paid = await db
    .select({ id: bookings.id, userId: bookings.userId, ref: bookings.ref, total: bookings.totalFcfa, phone: bookings.passengerPhone, userPhone: users.phone })
    .from(bookings)
    .innerJoin(users, eq(bookings.userId, users.id))
    .where(and(eq(bookings.tripId, tripId), eq(bookings.status, "confirmed")));

  await db.transaction(async (tx) => {
    await tx.update(trips).set({ status: "cancelled" }).where(eq(trips.id, tripId));
    if (paid.length) {
      const ids = paid.map((b) => b.id);
      await tx.update(bookings).set({ status: "cancelled" }).where(inArray(bookings.id, ids));
      await tx.update(tickets).set({ status: "cancelled" }).where(inArray(tickets.bookingId, ids));
      await tx.execute(sql`update payments set status = 'refunded' where status = 'success' and booking_id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`);
    }
    await tx.update(bookings).set({ status: "expired" }).where(and(eq(bookings.tripId, tripId), eq(bookings.status, "pending")));
    await tx.update(counterSales).set({ status: "released" }).where(and(eq(counterSales.tripId, tripId), eq(counterSales.status, "sold")));
  });

  const why = reason?.trim() ? ` Motif : ${reason.trim().slice(0, 120)}.` : "";
  for (const b of paid) {
    await notifyUser({
      userId: b.userId,
      title: "Départ annulé par l'agence",
      body: `Réservation ${b.ref} : remboursement intégral de ${b.total.toLocaleString("fr-FR")} FCFA.${why} Vous pouvez réserver un autre départ.`,
      kind: "annulation-agence",
      phone: b.phone ?? b.userPhone,
    });
  }
  return { refunded: paid.length };
}
