import { currentUser } from "@/lib/auth";
import { BookingError, cancelBooking, orderMeal } from "@/lib/booking";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Ctx) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Authentification requise." }, { status: 401 });
  const { id } = await params;
  const bookingId = Number(id);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "cancel");

  try {
    if (action === "cancel") {
      const result = await cancelBooking(bookingId, user.id);
      return Response.json({ ok: true, ...result });
    }
    if (action === "meal") {
      const stopName = String(body.stopName ?? "");
      const meal = String(body.meal ?? "");
      const priceFcfa = Number(body.priceFcfa ?? 0);
      if (!stopName || !meal || priceFcfa <= 0) {
        return Response.json({ error: "Commande repas incomplète." }, { status: 400 });
      }
      const order = await orderMeal({
        bookingId,
        stopName,
        restaurant: body.restaurant ? String(body.restaurant) : undefined,
        meal,
        priceFcfa,
      });
      return Response.json({ ok: true, order });
    }
    return Response.json({ error: "Action inconnue." }, { status: 400 });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "Erreur inattendue." }, { status: 500 });
  }
}
