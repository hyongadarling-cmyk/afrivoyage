import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events, notifications, orders, partners } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { BookingError } from "@/lib/booking";
import { createOrder, partnerOrders } from "@/lib/partners";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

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

  try {
    if (kind === "hotel") {
      const partnerId = Number(body.partnerId);
      const nights = Math.max(1, Number(body.nights ?? 1));
      const rooms = Math.max(1, Number(body.rooms ?? 1));
      const [partner] = await db.select().from(partners).where(eq(partners.id, partnerId)).limit(1);
      if (!partner) throw new BookingError("Hôtel introuvable", 404);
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
        meta: { checkIn: String(body.checkIn ?? ""), nights, rooms, city: partner.city },
      });
      return Response.json({
        ok: true,
        ...result,
        message: `${partner.name} confirmé pour ${nights} nuit(s) — ${fcfa(result.total)} payés, commission partenaire ${fcfa(result.commission)}.`,
      });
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
      const result = await createOrder({
        userId: user.id,
        kind: "meal",
        partnerId,
        label: `${String(body.meal ?? "Menu du jour")} — ${partner.name}${partner.stopServed ? ` (${partner.stopServed})` : ""}`,
        amount: Number(body.priceFcfa ?? partner.priceFromFcfa),
        quantity: Math.max(1, Number(body.quantity ?? 1)),
        method,
        commissionPct: partner.commissionPct,
        meta: { stop: partner.stopServed ?? partner.city },
      });
      return Response.json({
        ok: true,
        ...result,
        message: `Commande transmise à ${partner.name} : elle sera prête à l'arrêt, le restaurant connaît déjà l'heure d'arrivée du bus.`,
      });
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
