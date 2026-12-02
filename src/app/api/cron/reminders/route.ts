import { sendDepartureReminders } from "@/lib/agency-tools";
import { releaseExpiredHolds } from "@/lib/booking";

export const dynamic = "force-dynamic";

/* Appelé chaque jour par Vercel Cron (voir vercel.json). Protégé par CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Non autorisé" }, { status: 401 });
  }
  await releaseExpiredHolds();
  const reminders = await sendDepartureReminders();
  return Response.json({ ok: true, reminders });
}
