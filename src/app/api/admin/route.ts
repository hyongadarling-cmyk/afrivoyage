import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agencies, partners } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "admin") return Response.json({ error: "Accès administrateur requis." }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = Number(body.id);
  const active = body.active === true;
  if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Identifiant invalide." }, { status: 400 });

  if (body.action === "agency-status") {
    const renewal = new Date(Date.now() + 30 * 86400000);
    await db
      .update(agencies)
      .set(active ? { subscriptionStatus: "active", subscriptionPlan: "pro", subscriptionRenewalAt: renewal } : { subscriptionStatus: "suspendu" })
      .where(eq(agencies.id, id));
    return Response.json({ ok: true });
  }
  if (body.action === "partner-status") {
    await db.update(partners).set({ status: active ? "actif" : "suspendu" }).where(eq(partners.id, id));
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Action inconnue." }, { status: 400 });
}
