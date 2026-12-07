import { currentUser } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings, payments } from "@/db/schema";
import { BookingError, failBookingPayment, payBooking, sendTip } from "@/lib/booking";
import { cinetpayEnabled, initCinetpay } from "@/lib/cinetpay";
import { refCode } from "@/lib/utils";
import { DEMO } from "@/lib/demo";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour payer." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = String(body.kind ?? "pay");
  const bookingId = Number(body.bookingId);

  /* Jamais de paiement simulé en production : sans CinetPay, aucune réservation n'est confirmée */
  if (!cinetpayEnabled() && !DEMO) {
    return Response.json({ error: "Le paiement en ligne n'est pas encore activé. Votre réservation n'est pas débitée ; réessayez bientôt." }, { status: 503 });
  }

  try {
    if (kind === "tip") {
      const amount = Number(body.amount ?? 1000);
      if (![500, 1000, 2000, 5000].includes(amount)) {
        return Response.json({ error: "Montant de pourboire invalide." }, { status: 400 });
      }
      const result = await sendTip({ bookingId, amount, method: String(body.method ?? "mtn") });
      return Response.json({ ok: true, ...result });
    }

    /* Un voyageur ne peut payer que ses propres réservations */
    const [owned] = await db.select({ userId: bookings.userId, total: bookings.totalFcfa, ref: bookings.ref, status: bookings.status, name: bookings.passengerName }).from(bookings).where(eq(bookings.id, bookingId)).limit(1);
    if (!owned || (owned.userId !== user.id && user.role !== "admin")) return Response.json({ error: "Réservation introuvable." }, { status: 404 });
    const method = String(body.method ?? "mtn");
    if (!["mtn", "orange", "card"].includes(method)) {
      return Response.json({ error: "Moyen de paiement non pris en charge." }, { status: 400 });
    }
    const phone = body.phone ? String(body.phone) : undefined;
    if (method !== "card" && !/^\+?[\d\s]{8,}$/.test(phone ?? "")) {
      return Response.json({ error: "Numéro Mobile Money invalide (ex. +237 6 99 00 11 22)." }, { status: 400 });
    }
    if (cinetpayEnabled()) {
      if (owned.status !== "pending") return Response.json({ error: "Cette réservation n'est plus en attente de paiement." }, { status: 409 });
      const origin = new URL(request.url).origin;
      const transactionId = refCode("CP").replace(/[^A-Za-z0-9]/g, "");
      await db.insert(payments).values({ bookingId, method, amount: owned.total, status: "pending", transactionRef: transactionId, provider: "CinetPay", phone: phone ?? null, smsReceipt: "" });
      const init = await initCinetpay({ transactionId, amount: owned.total, description: `Billet AfriVoyage ${owned.ref}`, name: owned.name, email: user.email, phone: (phone ?? "").replace(/[^\d+]/g, ""), method, notifyUrl: `${origin}/api/payments/notify`, returnUrl: `${origin}/mes-voyages?paiement=${bookingId}` });
      if (!init.ok) return Response.json({ error: init.error }, { status: 502 });
      return Response.json({ ok: true, redirectUrl: init.url });
    }
    if (body.simulateFailure === true) {
      const failure = await failBookingPayment({ bookingId, method, phone });
      return Response.json(
        {
          ok: false,
          error: `Paiement ${failure.methodLabel} refusé par l'opérateur (réf. ${failure.transactionRef}). Aucun débit : vos sièges ont été libérés.`,
        },
        { status: 402 },
      );
    }
    const result = await payBooking({ bookingId, method, phone });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "Le paiement a échoué. Aucun débit n'a été effectué." }, { status: 500 });
  }
}
