import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { blockedDates, orders, partners, type PartnerOffer } from "@/db/schema";
import { notifyUser } from "@/lib/notify";
import { currentUser } from "@/lib/auth";
import { partnerOfOwner } from "@/lib/partners";

export const dynamic = "force-dynamic";

const MAX_IMAGE = 700_000; /* caractères d'une image compressée (≈ 500 Ko) */
const okImage = (v: unknown): string | null | undefined => {
  if (v === null || v === "") return null;
  if (typeof v !== "string") return undefined;
  if (/^https:\/\/\S+$/.test(v) && v.length < 600) return v;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < MAX_IMAGE) return v;
  return undefined;
};

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connexion requise." }, { status: 401 });
  const partner = await partnerOfOwner(user.id);
  if (!partner) return Response.json({ error: "Aucun établissement lié à ce compte." }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.action === "block") {
    const from = String(body.from ?? "");
    const to = String(body.to || body.from || "");
    const ok = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(`${d}T12:00:00Z`).getTime());
    if (!ok(from) || !ok(to) || to < from) return Response.json({ error: "Dates invalides (la fin ne peut pas précéder le début)." }, { status: 400 });
    if (new Date(`${to}T12:00:00Z`).getTime() - new Date(`${from}T12:00:00Z`).getTime() > 366 * 86400000) return Response.json({ error: "Période trop longue (un an maximum)." }, { status: 400 });
    await db.insert(blockedDates).values({ partnerId: partner.id, fromDay: from, toDay: to, reason: String(body.reason ?? "").trim().slice(0, 120) || null });
    return Response.json({ ok: true, message: "Période bloquée : plus de demande possible sur ces dates." });
  }
  if (body.action === "unblock") {
    await db.delete(blockedDates).where(and(eq(blockedDates.id, Number(body.id)), eq(blockedDates.partnerId, partner.id)));
    return Response.json({ ok: true, message: "Période rouverte." });
  }

  /* Accepter ou refuser une demande : seule l'établissement concerné le peut */
  if (body.action === "order-decision") {
    const [order] = await db.select().from(orders).where(and(eq(orders.id, Number(body.orderId)), eq(orders.partnerId, partner.id))).limit(1);
    if (!order) return Response.json({ error: "Demande introuvable." }, { status: 404 });
    if (order.status !== "en_attente") return Response.json({ error: "Cette demande a déjà reçu une réponse." }, { status: 409 });
    const accept = body.decision === "accept";
    const reason = String(body.reason ?? "").trim().slice(0, 160);
    if (!accept && reason.length < 3) return Response.json({ error: "Indiquez le motif du refus : le client le verra." }, { status: 400 });
    await db.update(orders).set({ status: accept ? "confirme" : "refuse", meta: { ...(order.meta ?? {}), ...(accept ? {} : { refusal: reason }) } }).where(eq(orders.id, order.id));
    await notifyUser({
      userId: order.userId,
      title: accept ? `${partner.name} a accepté votre demande` : `${partner.name} a refusé votre demande`,
      body: accept ? `${order.label} (réf. ${order.ref}) est confirmé. Contact : ${partner.contactPhone ?? "voir la fiche"}.` : `${order.label} (réf. ${order.ref}). Motif : ${reason}. Aucun montant n'est dû.`,
      kind: "reservation-partenaire",
      phone: String(order.meta?.guestPhone ?? ""),
    });
    return Response.json({ ok: true, message: accept ? "Demande acceptée, le client est prévenu." : "Demande refusée, le client est prévenu." });
  }

  const patch: Partial<typeof partners.$inferInsert> = {};

  const text = (key: string, max: number) => (typeof body[key] === "string" ? String(body[key]).trim().slice(0, max) : undefined);
  const description = text("description", 1200);
  const hours = text("openingHours", 120);
  const stop = text("stopServed", 140);
  const address = text("address", 200);
  if (description !== undefined) patch.description = description || null;
  if (hours !== undefined) patch.openingHours = hours || null;
  if (stop !== undefined) patch.stopServed = stop || null;
  if (address !== undefined) patch.address = address || null;
  const phone = text("contactPhone", 40);
  if (phone !== undefined) {
    if (phone && !/^\+?[\d\s]{8,}$/.test(phone)) return Response.json({ error: "Téléphone invalide (ex. +237 6 99 00 11 22)." }, { status: 400 });
    patch.contactPhone = phone || null;
  }

  if (body.priceFromFcfa !== undefined) {
    const price = Math.round(Number(body.priceFromFcfa));
    if (!(price >= 0 && price <= 10_000_000)) return Response.json({ error: "Prix invalide." }, { status: 400 });
    patch.priceFromFcfa = price;
  }
  if (body.capacity !== undefined) {
    const capacity = Math.round(Number(body.capacity));
    if (!(capacity >= 0 && capacity <= 5000)) return Response.json({ error: "Capacité invalide." }, { status: 400 });
    patch.capacity = capacity;
  }
  for (const [key, column] of [["coverUrl", "coverUrl"], ["logoUrl", "logoUrl"]] as const) {
    if (body[key] !== undefined) {
      const value = okImage(body[key]);
      if (value === undefined) return Response.json({ error: "Image invalide ou trop lourde (lien https ou photo compressée)." }, { status: 400 });
      patch[column] = value;
    }
  }
  if (Array.isArray(body.gallery)) {
    const images: string[] = [];
    for (const raw of body.gallery.slice(0, 5)) {
      const value = okImage(raw);
      if (value === undefined) return Response.json({ error: "Une photo de la galerie est invalide ou trop lourde." }, { status: 400 });
      if (value) images.push(value);
    }
    patch.gallery = images;
  }
  if (Array.isArray(body.offers)) {
    const offers: PartnerOffer[] = [];
    for (const raw of body.offers.slice(0, 30)) {
      const o = raw as Record<string, unknown>;
      const name = String(o.name ?? "").trim().slice(0, 80);
      const price = Math.round(Number(o.priceFcfa));
      if (!name) continue;
      if (!(price >= 0 && price <= 10_000_000)) return Response.json({ error: `Prix invalide pour « ${name} ».` }, { status: 400 });
      const note = String(o.note ?? "").trim().slice(0, 120);
      offers.push(note ? { name, priceFcfa: price, note } : { name, priceFcfa: price });
    }
    patch.offers = offers;
  }
  if (!Object.keys(patch).length) return Response.json({ error: "Rien à modifier." }, { status: 400 });
  const merged = { ...partner, ...patch };
  const missing = [!merged.logoUrl && "logo", !merged.coverUrl && "bannière", !merged.address && "adresse", !merged.contactPhone && "téléphone", !merged.openingHours && "horaires"].filter(Boolean);
  if (missing.length) return Response.json({ error: `Fiche incomplète : renseignez ${missing.join(", ")}.` }, { status: 400 });

  await db.update(partners).set(patch).where(eq(partners.id, partner.id));
  return Response.json({ ok: true, message: "Modifications enregistrées." });
}
