import { currentUser } from "@/lib/auth";
import { BookingError, failBookingPayment, payBooking, sendTip } from "@/lib/booking";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour payer." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = String(body.kind ?? "pay");
  const bookingId = Number(body.bookingId);

  try {
    if (kind === "tip") {
      const amount = Number(body.amount ?? 1000);
      if (![500, 1000, 2000, 5000].includes(amount)) {
        return Response.json({ error: "Montant de pourboire invalide." }, { status: 400 });
      }
      const result = await sendTip({ bookingId, amount, method: String(body.method ?? "mtn") });
      return Response.json({ ok: true, ...result });
    }

    const method = String(body.method ?? "mtn");
    if (!["mtn", "orange", "card"].includes(method)) {
      return Response.json({ error: "Moyen de paiement non pris en charge." }, { status: 400 });
    }
    const phone = body.phone ? String(body.phone) : undefined;
    if (method !== "card" && !/^\+?[\d\s]{8,}$/.test(phone ?? "")) {
      return Response.json({ error: "Numéro Mobile Money invalide (ex. +237 6 99 00 11 22)." }, { status: 400 });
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
