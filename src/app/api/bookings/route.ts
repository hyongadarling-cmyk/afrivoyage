import { currentUser } from "@/lib/auth";
import { createBooking, BookingError } from "@/lib/booking";
import { userBookings } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Authentification requise." }, { status: 401 });
  const rows = await userBookings(user.id);
  return Response.json({ bookings: rows });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour réserver." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const booking = await createBooking({
      userId: user.id,
      tripId: Number(body.tripId),
      seatLabels: Array.isArray(body.seatLabels) ? (body.seatLabels as string[]) : [],
      branchId: body.branchId ? Number(body.branchId) : undefined,
      passengerName: String(body.passengerName ?? user.name),
      passengerPhone: body.passengerPhone ? String(body.passengerPhone) : user.phone ?? undefined,
      withInsurance: Boolean(body.withInsurance),
      groupBooking: Boolean(body.groupBooking),
      roundTrip: Boolean(body.roundTrip),
      shareItinerary: Boolean(body.shareItinerary),
      trustedContact: body.trustedContact ? String(body.trustedContact) : undefined,
      selfieRef: body.selfieRef ? String(body.selfieRef) : user.selfieRef ?? undefined,
    });
    return Response.json({ ok: true, booking });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "Erreur inattendue lors de la réservation." }, { status: 500 });
  }
}
