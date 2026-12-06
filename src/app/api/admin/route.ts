import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adminLog, agencies, cities, partners, payouts, subscriptions } from "@/db/schema";
import { notifyUser } from "@/lib/notify";
import { agencyBalance } from "@/lib/settlement";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const trace = (adminId: number, action: string, target: unknown, detail?: string | null) =>
  db.insert(adminLog).values({ adminId, action, target: String(target ?? "").slice(0, 80), detail: detail?.slice(0, 240) ?? null }).catch(() => null);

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
    await trace(user.id, "city-add", name, region);
    return Response.json({ ok: true });
  }

  if (!Number.isInteger(id) || id < 1) return fail("Identifiant invalide.");

  if (action === "payout-add") {
    const amount = Math.round(Number(body.amount));
    const reference = String(body.reference ?? "").trim().slice(0, 80);
    if (!(amount >= 500)) return fail("Montant invalide (minimum 500 FCFA).");
    if (reference.length < 3) return fail("Indiquez la référence du virement (ex. numéro de transaction Mobile Money).");
    const balance = await agencyBalance(id);
    if (amount > balance.available) return fail(`Montant supérieur au solde disponible (${balance.available.toLocaleString("fr-FR")} FCFA).`);
    await db.insert(payouts).values({ agencyId: id, amountFcfa: amount, reference, note, createdBy: user.id });
    await trace(user.id, "payout-add", `agence ${id}`, `${amount} FCFA · ${reference}`);
    const [agency] = await db.select({ ownerId: agencies.ownerId, name: agencies.name }).from(agencies).where(eq(agencies.id, id)).limit(1);
    if (agency?.ownerId) await notifyUser({ userId: agency.ownerId, title: "Virement AfriVoyage envoyé", body: `${amount.toLocaleString("fr-FR")} FCFA versés à ${agency.name} (réf. ${reference}).`, kind: "reversement" });
    return Response.json({ ok: true });
  }
  await trace(user.id, action, `${action.startsWith("partner") ? "partenaire" : action.startsWith("subscription") ? "abonnement" : "agence"} ${id}`, body.decision ? String(body.decision) + (note ? ` · ${note}` : "") : active ? "activé" : "suspendu");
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
