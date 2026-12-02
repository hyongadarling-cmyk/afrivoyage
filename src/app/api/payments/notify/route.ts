import { eq } from "drizzle-orm";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { BookingError, failBookingPayment, payBooking } from "@/lib/booking";
import { checkCinetpay, cinetpayEnabled } from "@/lib/cinetpay";

export const dynamic = "force-dynamic";

/* Webhook CinetPay : l'état réel est revérifié auprès de CinetPay avant de confirmer. */
export async function POST(request: Request) {
  if (!cinetpayEnabled()) return new Response("off", { status: 200 });
  let transactionId = "";
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("json")) transactionId = String(((await request.json()) as Record<string, unknown>).cpm_trans_id ?? "");
    else transactionId = String((await request.formData()).get("cpm_trans_id") ?? "");
  } catch {
    return new Response("bad", { status: 400 });
  }
  if (!transactionId) return new Response("missing", { status: 400 });

  const [payment] = await db.select().from(payments).where(eq(payments.transactionRef, transactionId)).limit(1);
  if (!payment || payment.status !== "pending") return new Response("ok", { status: 200 });

  const check = await checkCinetpay(transactionId);
  try {
    if (check.status === "ACCEPTED" && check.amount >= payment.amount) {
      await payBooking({ bookingId: payment.bookingId, method: payment.method, phone: payment.phone ?? undefined, externalRef: transactionId });
    } else if (check.status === "REFUSED") {
      await db.update(payments).set({ status: "failed" }).where(eq(payments.id, payment.id));
      await failBookingPayment({ bookingId: payment.bookingId, method: payment.method, phone: payment.phone ?? undefined });
    }
  } catch (error) {
    if (!(error instanceof BookingError)) return new Response("retry", { status: 500 });
  }
  return new Response("ok", { status: 200 });
}
