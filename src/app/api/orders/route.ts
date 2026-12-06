import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events, notifications, orders, partners } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { BookingError } from "@/lib/booking";
import { isBlocked } from "@/lib/availability";
import { mealPrice } from "@/lib/menus";
import { notifyUser } from "@/lib/notify";
import { createOrder, partnerOrders } from "@/lib/partners";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function tellPartner(ownerId: number | null, title: string, body: string) {
  if (ownerId) await notifyUser({ userId: ownerId, title, body, kind: "reservation-partenaire" });
}

/* La fiche affichée au client : qui réserve, chez qui, quoi, combien, et le vrai statut */
function summaryOf(result: { order: { ref: string; label: string; quantity: number; status: string; meta: Record<string, string | number> | null }; total: number }, partner: { name: string; city: string; address: string | null; contactPhone: string | null }, guestName: string, guestPhone: string, method: string) {
  return {
    ref: result.order.ref,
    status: result.order.status,
    label: result.order.label,
    quantity: result.order.quantity,
    total: result.total,
    method,
    checkIn: result.order.meta?.checkIn ?? null,
    notes: result.order.meta?.notes ?? null,
    guest: { name: guestName, phone: guestPhone },
    partner: { name: partner.name, city: partner.city, address: partner.address, phone: partner.contactPhone },
  };
}

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ orders: [] });
  const rows = await partnerOrders(user.id);
  return Response.json({ orders: rows });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour payer cette commande." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = String(body.kind ?? "");
  const method = String(body.method ?? "mtn");
  /* Qui réserve : le nom et le téléphone du client, que l'établissement doit connaître */
  const guestName = String(body.guestName ?? "").trim().slice(0, 120) || user.name;
  const guestPhone = String(body.guestPhone ?? "").replace(/[^\d+ ]/g, "").trim().slice(0, 30) || (user.phone ?? "");
  const notes = String(body.notes ?? "").trim().slice(0, 200);
  const partnerKinds = ["hotel", "meal"];
  if (partnerKinds.includes(kind) && (guestName.length < 2 || guestPhone.replace(/\D/g, "").length < 8)) {
    return Response.json({ error: "Indiquez votre nom et un numéro de téléphone joignable : l'établissement en a besoin pour confirmer." }, { status: 400 });
  }

  try {
    if (kind === "hotel") {
      const partnerId = Number(body.partnerId);
      const nights = Math.max(1, Number(body.nights ?? 1));
      const rooms = Math.max(1, Number(body.rooms ?? 1));
      const [partner] = await db.select().from(partners).where(eq(partners.id, partnerId)).limit(1);
      if (!partner) throw new BookingError("Hôtel introuvable", 404);
      const checkIn = String(body.checkIn ?? "");
      const checkInDate = new Date(`${checkIn}T12:00:00+01:00`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || Number.isNaN(checkInDate.getTime()) || checkInDate.getTime() < Date.now() - 86400000 || checkInDate.getTime() > Date.now() + 366 * 86400000) {
        throw new BookingError("Choisissez une date d'arrivée valide (dans les 12 prochains mois).");
      }
      if (partner.status !== "actif") throw new BookingError("Cet établissement n'accepte pas de réservation pour le moment.", 409);
      const closed = await isBlocked(partner.id, checkIn, nights);
      if (closed) throw new BookingError(`L'établissement n'accepte pas de demande sur cette période : ${closed}.`, 409);
      const amount = partner.priceFromFcfa * rooms;
      const result = await createOrder({
        userId: user.id,
        kind: "hotel",
        partnerId,
        label: `${partner.name} · ${rooms} chambre${rooms > 1 ? "s" : ""} × ${nights} nuit${nights > 1 ? "s" : ""}`,
        amount,
        quantity: nights,
        method,
        commissionPct: partner.commissionPct,
        status: "en_attente",
        meta: { checkIn, nights, rooms, city: partner.city, guestName, guestPhone, notes },
      });
      await tellPartner(partner.ownerId, `Nouvelle demande de réservation : ${guestName}`, `${result.order.label} · arrivée le ${checkIn} · ${fcfa(result.total)} · tél. ${guestPhone}. Acceptez ou refusez dans « Mon établissement ».`);
      return Response.json({ ok: true, ...result, summary: summaryOf(result, partner, guestName, guestPhone, method), message: "Demande envoyée à l'établissement." });
    }

    if (kind === "event") {
      const eventId = Number(body.eventId);
      const seats = Math.max(1, Number(body.quantity ?? 1));
      const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
      if (!event) throw new BookingError("Événement introuvable", 404);
      if (event.seatsSold + seats > event.seatsTotal) {
        throw new BookingError(`Il ne reste que ${Math.max(0, event.seatsTotal - event.seatsSold)} place(s).`, 409);
      }
      const result = await createOrder({
        userId: user.id,
        kind: "event",
        eventId,
        label: `${event.title} · ${event.venue}, ${event.city}`,
        amount: event.priceFcfa,
        quantity: seats,
        method,
        commissionPct: 8,
        meta: { startsAt: event.startsAt.toISOString(), city: event.city },
      });
      return Response.json({ ok: true, ...result, message: `${seats} billet(s) réservé(s) pour « ${event.title} ».` });
    }

    if (kind === "meal") {
      const partnerId = Number(body.partnerId);
      const [partner] = await db.select().from(partners).where(eq(partners.id, partnerId)).limit(1);
      if (!partner) throw new BookingError("Restaurant introuvable", 404);
      if (partner.status !== "actif") throw new BookingError("Cet établissement n'accepte pas de commande pour le moment.", 409);
      const mealLabel = String(body.meal ?? "");
      const unitPrice = mealPrice({ priceFromFcfa: partner.priceFromFcfa, offers: partner.offers }, mealLabel);
      if (unitPrice === null) throw new BookingError("Ce plat n'est plus au menu.", 409);
      const result = await createOrder({
        userId: user.id,
        kind: "meal",
        partnerId,
        label: `${mealLabel} — ${partner.name}${partner.stopServed ? ` (${partner.stopServed})` : ""}`,
        amount: unitPrice,
        quantity: Math.max(1, Number(body.quantity ?? 1)),
        method,
        commissionPct: partner.commissionPct,
        status: "en_attente",
        meta: { stop: partner.stopServed ?? partner.city, guestName, guestPhone, notes },
      });
      await tellPartner(partner.ownerId, `Nouvelle commande : ${guestName}`, `${result.order.label} × ${result.order.quantity} · ${fcfa(result.total)} · tél. ${guestPhone}. Acceptez ou refusez dans « Mon établissement ».`);
      return Response.json({ ok: true, ...result, summary: summaryOf(result, partner, guestName, guestPhone, method), message: "Commande envoyée à l'établissement." });
    }

    return Response.json({ error: "Type de commande inconnu." }, { status: 400 });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "Paiement refusé, aucun débit effectué." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Authentification requise." }, { status: 401 });
  const url = new URL(request.url);
  const id = Number(url.searchParams.get("id"));
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order || order.userId !== user.id) return Response.json({ error: "Commande introuvable." }, { status: 404 });
  await db.update(orders).set({ status: "annulee" }).where(eq(orders.id, order.id));
  await db.insert(notifications).values({
    userId: user.id,
    title: `Commande ${order.ref} annulée`,
    body: `Remboursement de ${fcfa(Math.round(order.amount * 0.9))} sur votre Mobile Money sous 48 h (10 % de frais de dossier).`,
    kind: "remboursement",
    channel: "SMS",
  });
  return Response.json({ ok: true, refund: Math.round(order.amount * 0.9) });
}
