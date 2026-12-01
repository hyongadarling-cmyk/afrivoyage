import { currentUser } from "@/lib/auth";
import { BookingError, joinWaitlist, raiseSos } from "@/lib/booking";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Authentification requise." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = String(body.kind ?? "sos");

  try {
    if (kind === "waitlist") {
      const tripId = Number(body.tripId);
      const zone = String(body.zone ?? "milieu");
      if (!["avant", "milieu", "arriere"].includes(zone)) {
        return Response.json({ error: "Zone invalide." }, { status: 400 });
      }
      const result = await joinWaitlist(tripId, user.id, zone);
      return Response.json({ ok: true, ...result });
    }

    if (!["sos", "arret", "accident"].includes(kind)) {
      return Response.json({ error: "Type d'alerte invalide." }, { status: 400 });
    }
    const result = await raiseSos({
      userId: user.id,
      bookingId: body.bookingId ? Number(body.bookingId) : undefined,
      kind,
      lat: body.lat ? Number(body.lat) : undefined,
      lng: body.lng ? Number(body.lng) : undefined,
      message: body.message ? String(body.message) : undefined,
    });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "Erreur inattendue." }, { status: 500 });
  }
}
