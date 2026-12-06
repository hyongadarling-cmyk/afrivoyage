import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import {
  agencies as agenciesTable,
  bookings,
  loyaltyEvents,
  blacklist,
  mealOrders,
  notifications,
  payments,
  seats,
  sosAlerts,
  branches as branchesTable,
  cities as citiesTable,
  tickets,
  trips,
  users,
  vehicles as vehiclesTable,
  waitlist,
} from "@/db/schema";
import { sendMessage, smsConfigured } from "@/lib/notify";
import { fcfa, fmtDayLong, fmtTime, refCode } from "@/lib/utils";

export const COMMISSION_RATE = 0.05;
export const LOYALTY_POINTS_PER_TRIP = 64;

export class BookingError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function loadTrip(tripId: number) {
  const rows = await db.select().from(trips).where(eq(trips.id, tripId)).limit(1);
  const found = rows[0];
  if (!found) throw new BookingError("Trajet introuvable", 404);
  return found;
}

export async function createBooking(input: {
  userId: number;
  tripId: number;
  seatLabels: string[];
  branchId?: number;
  passengerName: string;
  passengerPhone?: string;
  withInsurance: boolean;
  groupBooking: boolean;
  roundTrip: boolean;
  shareItinerary: boolean;
  trustedContact?: string;
  selfieRef?: string;
}) {
  await ensureSeeded();
  await releaseExpiredHolds();
  if (!input.seatLabels.length) throw new BookingError("Choisissez au moins un siège.");
  const trip = await loadTrip(input.tripId);
  if (trip.status !== "scheduled") throw new BookingError("Ce départ n'est plus disponible.", 409);
  /* Les ventes en ligne se ferment 30 minutes avant le départ : le contrôleur doit pouvoir fermer sa liste */
  if (trip.departAt.getTime() < Date.now() + 30 * 60000) throw new BookingError("Les réservations en ligne sont closes pour ce départ (moins de 30 minutes avant l'heure).", 409);
  if (input.seatLabels.length > 8) throw new BookingError("8 sièges maximum par réservation.");

  /* Une agence a des guichets dans plusieurs villes et quartiers : le voyageur choisit où il monte */
  const [originCity] = await db.select({ name: citiesTable.name }).from(citiesTable).where(eq(citiesTable.id, trip.originCityId)).limit(1);
  const agencyBranchesHere = await db
    .select({ id: branchesTable.id })
    .from(branchesTable)
    .where(and(eq(branchesTable.agencyId, trip.agencyId), eq(branchesTable.city, originCity?.name ?? "")));
  let boardingBranchId: number | null = null;
  if (agencyBranchesHere.length) {
    if (!input.branchId) throw new BookingError("Choisissez le guichet (quartier) où vous prenez le bus.");
    if (!agencyBranchesHere.some((b) => b.id === input.branchId)) throw new BookingError("Ce guichet ne dépend pas de cette agence dans la ville de départ.");
    boardingBranchId = input.branchId;
  }

  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user) throw new BookingError("Compte introuvable", 401);

  const banned = await db
    .select()
    .from(blacklist)
    .where(sql`lower(${blacklist.passengerName}) = lower(${input.passengerName.trim()})`)
    .limit(1);
  if (banned.length) {
    throw new BookingError(
      `Réservation bloquée : ${input.passengerName} figure sur la liste noire partagée des agences (${banned[0].reason}).`,
      403,
    );
  }

  let created: typeof bookings.$inferSelect | undefined;

  await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(seats)
      .where(and(eq(seats.tripId, input.tripId), inArray(seats.label, input.seatLabels)))
      /* Verrou : deux voyageurs qui cliquent en même temps sur le même siège ne peuvent pas tous deux réussir */
      .for("update");
    if (rows.length !== input.seatLabels.length) throw new BookingError("Un siège sélectionné n'existe plus sur ce bus.", 409);
    const taken = rows.filter((r) => r.status !== "free");
    if (taken.length) {
      throw new BookingError(
        `Désolé, ${taken.map((t) => t.label).join(", ")} vient d'être réservé. Choisissez un autre siège.`,
        409,
      );
    }
    const seatsCount = rows.length;
    const unit = input.groupBooking && seatsCount >= 3
      ? Math.round((trip.priceFcfa * (100 - trip.groupDiscountPct)) / 100 / 500) * 500
      : trip.priceFcfa;
    const frequentDiscount = user.frequentMember ? Math.round(unit * 0.1 * seatsCount) : 0;
    const insurance = input.withInsurance ? trip.insuranceFcfa * seatsCount : 0;
    const total = unit * seatsCount + insurance - frequentDiscount;
    const commission = Math.round(unit * seatsCount * COMMISSION_RATE);

    const [booking] = await tx
      .insert(bookings)
      .values({
        ref: refCode("AV"),
        userId: input.userId,
        tripId: input.tripId,
        boardingBranchId,
        passengerName: input.passengerName.trim(),
        passengerPhone: input.passengerPhone ?? user.phone ?? null,
        selfieRef: input.selfieRef ?? user.selfieRef ?? null,
        seatLabels: input.seatLabels,
        seatsCount,
        totalFcfa: total,
        insuranceFcfa: insurance,
        commissionFcfa: commission,
        status: "pending",
        roundTrip: input.roundTrip,
        groupBooking: input.groupBooking,
        shareItinerary: input.shareItinerary,
        trustedContact: input.shareItinerary ? input.trustedContact ?? user.trustedContactName ?? null : null,
      })
      .returning();

    await tx
      .update(seats)
      .set({ status: "booked", bookingId: booking.id })
      .where(and(eq(seats.tripId, input.tripId), inArray(seats.label, input.seatLabels)));

    created = booking;
  });

  if (!created) throw new BookingError("Réservation impossible, réessayez.", 500);
  return created;
}

export async function payBooking(input: { bookingId: number; method: string; phone?: string; externalRef?: string }) {
  await ensureSeeded();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
  if (!booking) throw new BookingError("Réservation introuvable", 404);
  if (booking.status === "confirmed") throw new BookingError("Cette réservation est déjà payée.", 409);
  if (booking.status === "cancelled") throw new BookingError("Cette réservation est annulée.", 409);

  const trip = await loadTrip(booking.tripId);
  const [user] = await db.select().from(users).where(eq(users.id, booking.userId)).limit(1);
  const transactionRef = refCode("CP");
  const methodLabel = input.method === "mtn" ? "MTN MoMo" : input.method === "orange" ? "Orange Money" : "Carte bancaire";

  const receipt = `AfriVoyage: paiement ${methodLabel} de ${fcfa(booking.totalFcfa)} confirme. Reservation ${booking.ref}. Bon voyage !`;
  /* Paiement réel : la ligne "pending" créée au départ du paiement passe à "success" */
  const [payment] = input.externalRef
    ? await db.update(payments).set({ status: "success", smsReceipt: receipt }).where(and(eq(payments.transactionRef, input.externalRef), eq(payments.bookingId, booking.id))).returning()
    : await db
        .insert(payments)
        .values({
          bookingId: booking.id,
          method: input.method,
          amount: booking.totalFcfa,
          status: "success",
          transactionRef,
          provider: "Démo",
          phone: input.phone ?? booking.passengerPhone ?? null,
          smsReceipt: receipt,
        })
        .returning();

  const seatLabels = booking.seatLabels.length ? booking.seatLabels : ["A1"];
  await db.insert(tickets).values(
    seatLabels.map((label) => ({
      bookingId: booking.id,
      tripId: booking.tripId,
      seatLabel: label,
      passengerName: booking.passengerName,
      code: `AVT-${booking.ref.replace("AV-", "")}-${label}`,
      priorityBoarding: label.startsWith("A") || label.startsWith("B"),
    })),
  );

  await db.update(bookings).set({ status: "confirmed", paymentMethod: input.method }).where(eq(bookings.id, booking.id));

  if (user) {
    const tripsCount = user.tripsCount + 1;
    const freeTrip = tripsCount % 10 === 0;
    await db
      .update(users)
      .set({
        tripsCount,
        loyaltyPoints: user.loyaltyPoints + LOYALTY_POINTS_PER_TRIP,
        phone: input.phone ?? user.phone,
      })
      .where(eq(users.id, user.id));

    await db.insert(notifications).values([
      {
        userId: user.id,
        title: `Paiement confirmé — ${booking.ref}`,
        body: smsConfigured()
          ? `${methodLabel} · ${fcfa(booking.totalFcfa)} · reçu envoyé par message au ${input.phone ?? user.phone ?? "votre numéro"}.`
          : `${methodLabel} · ${fcfa(booking.totalFcfa)} · votre billet QR est dans « Mes voyages ».`,
        kind: "paiement",
        channel: smsConfigured() ? "SMS + push" : "push",
      },
      {
        userId: user.id,
        title: `Rappel : départ ${fmtDayLong(trip.departAt)} à ${fmtTime(trip.departAt)}`,
        body: "Rappel automatique programmé 24 h avant le départ. Présentez-vous 30 minutes avant avec votre QR code.",
        kind: "rappel",
        channel: "SMS",
      },
      {
        userId: user.id,
        title: `AfriRewards : +${LOYALTY_POINTS_PER_TRIP} points`,
        body: freeTrip
          ? "🎉 10ème voyage atteint : votre prochain trajet est offert !"
          : `Plus que ${10 - (tripsCount % 10)} voyage(s) avant le trajet offert.`,
        kind: "reward",
      },
    ]);

    if (booking.shareItinerary && booking.trustedContact) {
      await db.insert(notifications).values({
        userId: user.id,
        title: "Itinéraire partagé avec votre contact de confiance",
        body: `${booking.trustedContact} reçoit le lien de suivi, l'heure de départ, la plaque du bus et sera prévenu automatiquement à l'arrivée en ville.`,
        kind: "securite",
        channel: "SMS",
      });
    }
  }

  await sendMessage(input.phone ?? booking.passengerPhone ?? user?.phone, `AfriVoyage: paiement ${methodLabel} de ${fcfa(booking.totalFcfa)} confirme. Reservation ${booking.ref}. Billet: Mes voyages.`).catch(() => null);

  /* Liste d'attente : une place payée peut libérer une zone → on prévient le premier en attente */
  const waiting = await db
    .select()
    .from(waitlist)
    .where(eq(waitlist.tripId, booking.tripId))
    .orderBy(waitlist.position)
    .limit(3);
  for (const entry of waiting) {
    if (!entry.notified) {
      await db
        .update(waitlist)
        .set({ notified: true })
        .where(eq(waitlist.id, entry.id));
      await db.insert(notifications).values({
        userId: entry.userId,
        title: "Une place vient de bouger 🎉",
        body: `Liste d'attente zone ${entry.zone} : une place s'est libérée sur ce trajet. Confirmez sous 30 minutes.`,
        kind: "waitlist",
        channel: "SMS",
      });
    }
  }

  return { booking: { ...booking, status: "confirmed" }, payment };
}

export async function failBookingPayment(input: { bookingId: number; method: string; phone?: string }) {
  await ensureSeeded();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
  if (!booking) throw new BookingError("Réservation introuvable", 404);
  const transactionRef = refCode("CPF");
  const methodLabel = input.method === "mtn" ? "MTN MoMo" : input.method === "orange" ? "Orange Money" : "Carte bancaire";

  await db.insert(payments).values({
    bookingId: booking.id,
    method: input.method,
    amount: booking.totalFcfa,
    status: "fail",
    transactionRef,
    provider: "CinetPay",
    phone: input.phone ?? booking.passengerPhone ?? null,
    smsReceipt: `AfriVoyage: paiement ${methodLabel} echoue (${transactionRef}). Aucun debit effectue. Vos sieges sont liberes.`,
  });
  await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, booking.id));
  await db.update(seats).set({ status: "free", bookingId: null }).where(eq(seats.bookingId, booking.id));
  await db.update(tickets).set({ status: "cancelled" }).where(eq(tickets.bookingId, booking.id));
  await db.insert(notifications).values({
    userId: booking.userId,
    title: "Paiement échoué — aucun débit",
    body: `${methodLabel} · réf. ${transactionRef}. Statut transactionnel clair : échouée. Vos sièges ont été libérés immédiatement, vous pouvez réserver à nouveau.`,
    kind: "paiement",
    channel: "SMS + push",
  });
  return { transactionRef, methodLabel };
}

export async function cancelBooking(bookingId: number, userId: number | null) {
  await ensureSeeded();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking) throw new BookingError("Réservation introuvable", 404);
  if (userId && booking.userId !== userId) throw new BookingError("Action interdite", 403);

  const trip = await loadTrip(booking.tripId);
  const hoursBefore = (trip.departAt.getTime() - Date.now()) / 3600000;
  const refundRate = hoursBefore >= 24 ? 1 : hoursBefore >= 3 ? 0.7 : 0;
  const refund = Math.round(booking.totalFcfa * refundRate);

  await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, bookingId));
  await db
    .update(seats)
    .set({ status: "free", bookingId: null })
    .where(eq(seats.bookingId, bookingId));
  await db.update(tickets).set({ status: "cancelled" }).where(eq(tickets.bookingId, bookingId));
  await db.insert(notifications).values({
    userId: booking.userId,
    title: refundRate ? `Remboursement de ${fcfa(refund)} en cours` : "Annulation enregistrée",
    body: refundRate
      ? `${Math.round(refundRate * 100)} % remboursés sur votre Mobile Money sous 48 h (caution numérique de l'agence).`
      : "Moins de 3 h avant le départ : aucun remboursement, mais un report gratuit reste possible une fois.",
    kind: "remboursement",
    channel: "SMS",
  });

  const waiting = await db.select().from(waitlist).where(eq(waitlist.tripId, booking.tripId)).orderBy(waitlist.position).limit(1);
  if (waiting[0]) {
    await db.update(waitlist).set({ notified: true }).where(eq(waitlist.id, waiting[0].id));
    await db.insert(notifications).values({
      userId: waiting[0].userId,
      title: `Place libérée en zone ${waiting[0].zone}`,
      body: "Une annulation vient de libérer une place sur votre trajet surveillé. SMS envoyé, confirmez sous 30 minutes.",
      kind: "waitlist",
      channel: "SMS",
    });
  }

  return { refund, refundRate };
}

export async function validateTicket(code: string, agencyId: number, at?: Date) {
  await ensureSeeded();
  const rows = await db
    .select({ ticket: tickets, trip: trips, booking: bookings })
    .from(tickets)
    .innerJoin(trips, eq(tickets.tripId, trips.id))
    .innerJoin(bookings, eq(tickets.bookingId, bookings.id))
    .where(eq(tickets.code, code.trim().toUpperCase()))
    .limit(1);
  const found = rows[0];
  if (!found) throw new BookingError("QR code inconnu", 404);
  if (found.trip.agencyId !== agencyId) throw new BookingError("Ce billet appartient à une autre agence.", 403);
  if (found.ticket.status === "checked") throw new BookingError("Billet déjà validé à l'embarquement.", 409);
  if (found.ticket.status === "cancelled") throw new BookingError("Billet annulé — refuser l'embarquement.", 409);
  if (!["confirmed", "completed"].includes(found.booking.status)) throw new BookingError("Réservation non payée.", 409);

  const when = at && at.getTime() <= Date.now() && at.getTime() > Date.now() - 2 * 86400000 ? at : new Date();
  await db.update(tickets).set({ status: "checked", checkedInAt: when }).where(eq(tickets.id, found.ticket.id));
  /* La réservation n'est terminée que lorsque tous ses billets (groupe) sont validés */
  const [{ left }] = await db
    .select({ left: sql<number>`count(*)::int` })
    .from(tickets)
    .where(and(eq(tickets.bookingId, found.booking.id), eq(tickets.status, "valid")));
  if (left === 0) {
    await db.update(bookings).set({ status: "completed" }).where(eq(bookings.id, found.booking.id));
    await awardLoyalty(found.booking.userId, found.booking.id, found.booking.totalFcfa - found.booking.insuranceFcfa);
  }

  return {
    passengerName: found.ticket.passengerName,
    seatLabel: found.ticket.seatLabel,
    selfieRef: found.booking.selfieRef,
    priorityBoarding: found.ticket.priorityBoarding,
    tripId: found.trip.id,
    departAt: found.trip.departAt,
  };
}

/* Un siège réservé mais jamais payé ne doit pas rester bloqué : libération après 20 minutes. */
export async function releaseExpiredHolds() {
  const expired = await db
    .update(bookings)
    .set({ status: "expired" })
    .where(and(eq(bookings.status, "pending"), sql`${bookings.createdAt} < now() - interval '20 minutes'`))
    .returning({ id: bookings.id });
  if (expired.length) {
    await db
      .update(seats)
      .set({ status: "free", bookingId: null })
      .where(inArray(seats.bookingId, expired.map((b) => b.id)));
  }
}

export async function joinWaitlist(tripId: number, userId: number, zone: string) {
  await ensureSeeded();
  const existing = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(waitlist)
    .where(and(eq(waitlist.tripId, tripId), eq(waitlist.zone, zone)));
  const position = (existing[0]?.value ?? 0) + 1;
  await db.insert(waitlist).values({ tripId, userId, zone, position });
  await db.insert(notifications).values({
    userId,
    title: `Liste d'attente zone ${zone} — position ${position}`,
    body: "Vous recevrez un SMS dès qu'une place se libère. La zone complète propose aussi une compensation : −1 000 FCFA ou embarquement prioritaire.",
    kind: "waitlist",
    channel: "SMS",
  });
  return { position };
}

export async function raiseSos(input: { userId: number; bookingId?: number; kind: string; lat?: number; lng?: number; message?: string }) {
  await ensureSeeded();
  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  const recipients = [
    "Secours 118 (Cameroun)",
    "Gendarmerie brigade routière",
    user?.trustedContactName ? `${user.trustedContactName} · ${user.trustedContactPhone ?? ""}` : "Contact de confiance",
  ];
  const [alert] = await db
    .insert(sosAlerts)
    .values({
      bookingId: input.bookingId ?? null,
      userId: input.userId,
      kind: input.kind,
      lat: input.lat ?? 4.0483 + Math.random() * 0.4,
      lng: input.lng ?? 9.7043 + Math.random() * 0.5,
      message: input.message ?? "Alerte discrète envoyée depuis le bus.",
      recipients,
      status: "envoye",
    })
    .returning();

  await db.insert(notifications).values({
    userId: input.userId,
    title: input.kind === "arret" ? "Arrêt urgent signalé au chauffeur" : "SOS transmis 🚨",
    body:
      input.kind === "arret"
        ? "Le chauffeur a reçu une demande discrète d'arrêt. Aucun autre passager n'est notifié."
        : `Position GPS partagée avec ${recipients.join(", ")}. Référence ${alert.id}.`,
    kind: "securite",
    channel: "SMS + push",
  });
  return { alert, recipients };
}

export async function orderMeal(input: { bookingId: number; stopName: string; restaurant?: string; meal: string; priceFcfa: number }) {
  await ensureSeeded();
  const commission = Math.round(input.priceFcfa * 0.15);
  const [order] = await db
    .insert(mealOrders)
    .values({
      bookingId: input.bookingId,
      stopName: input.stopName,
      restaurant: input.restaurant ?? null,
      meal: input.meal,
      priceFcfa: input.priceFcfa,
      commissionFcfa: commission,
      status: "commande transmise",
    })
    .returning();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
  if (booking) {
    await db.update(bookings).set({ mealFcfa: booking.mealFcfa + input.priceFcfa }).where(eq(bookings.id, booking.id));
    await db.insert(notifications).values({
      userId: booking.userId,
      title: `Repas réservé à ${input.stopName}`,
      body: `${input.meal} — ${fcfa(input.priceFcfa)}. Le restaurant connaît déjà l'heure d'arrivée du bus et le nombre de passagers.`,
      kind: "repas",
      channel: "SMS",
    });
  }
  return order;
}

export async function sendTip(input: { bookingId: number; amount: number; method: string }) {
  await ensureSeeded();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
  if (!booking) throw new BookingError("Réservation introuvable", 404);
  await db.update(bookings).set({ tipFcfa: booking.tipFcfa + input.amount }).where(eq(bookings.id, booking.id));
  await db.insert(payments).values({
    bookingId: booking.id,
    method: input.method,
    amount: input.amount,
    status: "success",
    transactionRef: refCode("TIP"),
    provider: "CinetPay",
    phone: booking.passengerPhone,
    smsReceipt: `AfriVoyage: pourboire de ${fcfa(input.amount)} transmis au chauffeur. Merci !`,
  });
  await db.insert(notifications).values({
    userId: booking.userId,
    title: "Pourboire transmis au chauffeur 🙏",
    body: `${fcfa(input.amount)} via Mobile Money, 100 % reversés. Le chauffeur voit votre note dans son historique.`,
    kind: "pourboire",
  });
  return { amount: input.amount };
}

export async function createAgencyTrip(input: {
  agencyId: number;
  vehicleId: number;
  originCityId: number;
  destCityId: number;
  departAt: Date;
  arriveAt: Date;
  priceFcfa: number;
  distanceKm?: number;
}) {
  await ensureSeeded();
  const [vehicle] = await db.select().from(vehiclesTable).where(eq(vehiclesTable.id, input.vehicleId)).limit(1);
  if (!vehicle) throw new BookingError("Bus introuvable", 404);
  if (vehicle.agencyId !== input.agencyId) throw new BookingError("Ce bus appartient à une autre agence.", 403);
  if (input.departAt.getTime() < Date.now()) throw new BookingError("Le départ doit être dans le futur.");
  if (input.arriveAt.getTime() <= input.departAt.getTime()) throw new BookingError("L'arrivée doit suivre le départ.");

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, input.agencyId)).limit(1);

  /* Guichets : chaque départ est rattaché à un point d'embarquement ville + zone.
     Si l'agence n'est pas encore présente dans la ville, un guichet est ouvert automatiquement. */
  const [originCity] = await db.select().from(citiesTable).where(eq(citiesTable.id, input.originCityId)).limit(1);
  const [destCity] = await db.select().from(citiesTable).where(eq(citiesTable.id, input.destCityId)).limit(1);
  const agencyBranches = await db.select().from(branchesTable).where(eq(branchesTable.agencyId, input.agencyId));

  async function ensureBranch(cityName: string | undefined) {
    if (!cityName) return null;
    const existing = agencyBranches.find((branch) => branch.city === cityName);
    if (existing) return existing.id;
    const [created] = await db
      .insert(branchesTable)
      .values({
        agencyId: input.agencyId,
        name: `${agency?.name ?? "Agence"} — Centre-ville`,
        city: cityName,
        zone: "Centre-ville",
        kind: "guichet",
        address: `Centre-ville, ${cityName}`,
        phone: agency?.city ? `+237 6 00 00 00 00` : null,
        hours: "05:00 – 21:00",
        counters: 2,
      })
      .returning();
    agencyBranches.push(created);
    return created.id;
  }
  const branchId = await ensureBranch(originCity?.name);
  const arrivalBranchId = (await ensureBranch(destCity?.name)) ?? branchId;

  const minutes = Math.round((input.arriveAt.getTime() - input.departAt.getTime()) / 60000);
  const safetyScore = Math.max(
    45,
    Math.min(99, Math.round((agency?.safety ?? 80) + (vehicle.driverRating - 4.5) * 8 - (minutes > 420 ? 4 : 0))),
  );

  const [trip] = await db
    .insert(trips)
    .values({
      agencyId: input.agencyId,
      vehicleId: input.vehicleId,
      originCityId: input.originCityId,
      destCityId: input.destCityId,
      departAt: input.departAt,
      arriveAt: input.arriveAt,
      distanceKm: input.distanceKm ?? 240,
      priceFcfa: Math.round(input.priceFcfa / 500) * 500,
      insuranceFcfa: 500,
      safetyScore,
      telemetry: { avgSpeed: 78, hardBrakes: 1, overspeed: 0, deviations: 0, hoursNoBreak: Math.max(1, Math.round(minutes / 120)) },
      stops:
        minutes >= 150
          ? [
              {
                name: "Relais routier d'Édéa",
                kind: "pipi",
                etaMin: Math.round(minutes * 0.4),
                durationMin: 15,
                amenities: ["Toilettes propres", "Eau", "Boutique"],
              },
            ]
          : [],
      branchId,
      arrivalBranchId,
      status: "scheduled",
    })
    .returning();

  const rows = Math.ceil(vehicle.capacity / vehicle.columns);
  const letters = "ABCDEFGHIJKLMN".slice(0, rows);
  const seatValues: Array<{
    tripId: number;
    label: string;
    row: number;
    col: number;
    zone: string;
    premium: boolean;
    side: string;
    status: string;
  }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 1; c <= vehicle.columns; c += 1) {
      const zone = r < Math.ceil(rows * 0.3) ? "avant" : r >= Math.floor(rows * 0.78) ? "arriere" : "milieu";
      seatValues.push({
        tripId: trip.id,
        label: `${letters[r]}${c}`,
        row: r + 1,
        col: c,
        zone,
        premium: zone === "avant",
        side: c === 1 || c === vehicle.columns ? "fenetre" : "couloir",
        status: "free",
      });
    }
  }
  await db.insert(seats).values(seatValues);
  return { trip, seats: seatValues.length, safetyScore };
}


/* Règle unique et publique : 1 point pour 100 FCFA de billet, crédité une fois le voyage effectué (QR scanné). */
export const LOYALTY_RULE = { fcfaPerPoint: 100 };

async function awardLoyalty(userId: number, bookingId: number, fareFcfa: number) {
  const points = Math.floor(Math.max(0, fareFcfa) / LOYALTY_RULE.fcfaPerPoint);
  if (points <= 0) return;
  try {
    const inserted = await db.insert(loyaltyEvents).values({ userId, points, reason: "voyage", ref: String(bookingId), note: "Voyage effectué" }).onConflictDoNothing().returning({ id: loyaltyEvents.id });
    if (inserted.length) await db.update(users).set({ loyaltyPoints: sql`${users.loyaltyPoints} + ${points}` }).where(eq(users.id, userId));
  } catch {
    /* un souci de points ne doit jamais bloquer l'embarquement */
  }
}
