import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agencies, cities, partners, subscriptions } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "admin") return fail("Accès administrateur requis.", 403);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "");
  const id = Number(body.id);
  const active = body.active === true;
  const note = String(body.note ?? "").trim().slice(0, 240) || null;

  if (action === "city-add") {
    const name = String(body.name ?? "").trim().slice(0, 90);
    const region = String(body.region ?? "").trim().slice(0, 120);
    if (name.length < 2 || region.length < 2) return fail("Nom de la ville et région obligatoires.");
    const existing = await db.select({ id: cities.id }).from(cities).where(eq(cities.name, name)).limit(1);
    if (existing.length) return fail("Cette ville existe déjà.", 409);
    await db.insert(cities).values({ name, region, country: "Cameroun", popularity: 2, mapX: 50, mapY: 50 });
    return Response.json({ ok: true });
  }

  if (!Number.isInteger(id) || id < 1) return fail("Identifiant invalide.");

  if (action === "agency-status") {
    const renewal = new Date(Date.now() + 30 * 86400000);
    await db
      .update(agencies)
      .set(active ? { subscriptionStatus: "active", subscriptionPlan: "pro", subscriptionRenewalAt: renewal } : { subscriptionStatus: "suspendu" })
      .where(eq(agencies.id, id));
    return Response.json({ ok: true });
  }
  if (action === "agency-verify") {
    const approved = body.decision === "verifie";
    if (!approved && !note) return fail("Indiquez le motif du refus : l'agence le verra.");
    await db
      .update(agencies)
      .set(approved ? { verificationStatus: "verifie", certified: true, verifiedAt: new Date(), verificationNote: null } : { verificationStatus: "refuse", verificationNote: note })
      .where(eq(agencies.id, id));
    return Response.json({ ok: true });
  }
  if (action === "partner-status") {
    await db.update(partners).set({ status: active ? "actif" : "suspendu" }).where(eq(partners.id, id));
    return Response.json({ ok: true });
  }
  if (action === "partner-verify") {
    const approved = body.decision === "actif";
    if (!approved && !note) return fail("Indiquez le motif du refus.");
    await db.update(partners).set(approved ? { status: "actif", verificationNote: null } : { status: "refuse", verificationNote: note }).where(eq(partners.id, id));
    return Response.json({ ok: true });
  }
  if (action === "subscription-activate") {
    await db.update(subscriptions).set({ status: "active", renewsAt: new Date(Date.now() + 30 * 86400000) }).where(eq(subscriptions.id, id));
    return Response.json({ ok: true });
  }
  return fail("Action inconnue.");
}
