import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { offers, partners } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { isBlocked } from "@/lib/availability";
import { notifyUser } from "@/lib/notify";
import { OFFER_TYPES, UNITS, getOffer, isOfferType } from "@/lib/offers";
import { createOrder, partnerOfOwner } from "@/lib/partners";
import { BookingError } from "@/lib/booking";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const okImage = (v: unknown): string | null | undefined => {
  if (v === null || v === "" || v === undefined) return null;
  if (typeof v !== "string") return undefined;
  if (/^https:\/\/\S+$/.test(v) && v.length < 600) return v;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 700_000) return v;
  return undefined;
};

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return fail("Connectez-vous pour continuer.", 401);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    /* --- devenir organisateur (guide, loueur, agence de circuits…) --- */
    if (body.action === "become-organizer") {
      if (await partnerOfOwner(user.id)) return fail("Ce compte gère déjà un établissement.", 409);
      const name = text(body.name, 160);
      const city = text(body.city, 90);
      const phone = text(body.phone, 40);
      if (name.length < 3 || city.length < 2 || phone.replace(/\D/g, "").length < 8) return fail("Nom, ville et téléphone valides obligatoires.");
      const dup = await db.select({ id: partners.id }).from(partners).where(eq(partners.name, name)).limit(1);
      if (dup.length) return fail("Un partenaire porte déjà ce nom.", 409);
      const slug = `${name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString(36).slice(-4)}`;
      await db.insert(partners).values({
        kind: "organisateur", name, slug, city, address: city, description: text(body.description, 1200) || null,
        rating: 0, reviewCount: 0, priceFromFcfa: 0, commissionPct: 10, contactName: user.name, contactPhone: phone, ownerId: user.id, status: "en attente", plan: "partenaire",
      });
      return Response.json({ ok: true, message: "Demande envoyée. Après vérification par l'équipe AfriVoyage, vous pourrez publier vos offres." });
    }

    /* --- demande de réservation d'une offre (le voyageur) --- */
    if (body.action === "request") {
      const offer = await getOffer(Number(body.offerId));
      if (!offer || offer.status !== "actif" || offer.partnerStatus !== "actif") return fail("Cette offre n'est plus disponible.", 404);
      if (offer.partnerOwnerId === user.id) return fail("C'est votre propre offre.");
      const guestName = text(body.guestName, 120) || user.name;
      const guestPhone = text(body.guestPhone, 30).replace(/[^\d+ ]/g, "") || (user.phone ?? "");
      if (guestName.length < 2 || guestPhone.replace(/\D/g, "").length < 8) return fail("Indiquez votre nom et un numéro de téléphone joignable.");
      const date = text(body.date, 10);
      const d = new Date(`${date}T12:00:00+01:00`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(d.getTime()) || d.getTime() < Date.now() - 86400000 || d.getTime() > Date.now() + 366 * 86400000) return fail("Choisissez une date valide (dans les 12 prochains mois).");
      const closed = await isBlocked(offer.partnerId, date, offer.unit === "nuit" ? Math.max(1, Math.min(Number(body.nights) || 1, 60)) : 1);
      if (closed) return fail(`Indisponible sur cette période : ${closed}.`, 409);
      const people = Math.max(1, Math.min(Number(body.people) || 1, offer.capacity ?? 50));
      const notes = text(body.notes, 200);
      /* hébergement : « personnes » = nombre de nuits ; sinon nombre de personnes ou de trajets */
      const qty = offer.unit === "nuit" ? Math.max(1, Math.min(Number(body.nights) || 1, 60)) : people;
      const result = await createOrder({
        userId: user.id, kind: "offre", label: `${offer.title} — ${offer.partnerName}`, amount: offer.priceFcfa, quantity: qty,
        partnerId: offer.partnerId, method: "demande", commissionPct: offer.commissionPct, status: "en_attente",
        meta: { date, people, guestName, guestPhone, notes, offerId: offer.id, unit: offer.unit },
      });
      if (offer.partnerOwnerId) await notifyUser({ userId: offer.partnerOwnerId, title: `Nouvelle demande : ${guestName}`, body: `${offer.title} · ${date} · ${people} pers. · ${fcfa(result.total)} · tél. ${guestPhone}. Répondez dans « Mon établissement ».`, kind: "reservation-partenaire" });
      return Response.json({ ok: true, summary: { ref: result.order.ref, title: offer.title, partner: offer.partnerName, phone: offer.partnerPhone, date, people, guestName, guestPhone, total: result.total, status: "en_attente" } });
    }

    /* --- gestion des offres (le partenaire) --- */
    const partner = await partnerOfOwner(user.id);
    if (!partner) return fail("Aucun établissement lié à ce compte.", 403);

    if (body.action === "save") {
      const type = body.type;
      if (!isOfferType(type)) return fail("Type d'offre invalide.");
      const title = text(body.title, 140);
      const city = text(body.city, 90);
      const price = Math.round(Number(body.priceFcfa));
      const unit = (UNITS as readonly string[]).includes(String(body.unit)) ? String(body.unit) : OFFER_TYPES[type].unit;
      if (title.length < 4 || city.length < 2) return fail("Titre et ville obligatoires.");
      if (!(price >= 0 && price <= 50_000_000)) return fail("Prix invalide.");
      const cover = okImage(body.cover);
      if (cover === undefined) return fail("Photo invalide ou trop lourde.");
      const capacity = body.capacity ? Math.max(1, Math.min(Math.round(Number(body.capacity)), 500)) : null;
      const values = { type, title, city, priceFcfa: price, unit, capacity, description: text(body.description, 1500) || null, duration: text(body.duration, 60) || null, included: text(body.included, 600) || null, excluded: text(body.excluded, 600) || null, cover };
      if (body.id) {
        const done = await db.update(offers).set(values).where(and(eq(offers.id, Number(body.id)), eq(offers.partnerId, partner.id))).returning({ id: offers.id });
        if (!done.length) return fail("Offre introuvable.", 404);
      } else {
        const [{ n }] = (await db.execute(`select count(*)::int as n from offers where partner_id = ${partner.id}`)).rows as Array<{ n: number }>;
        if (n >= 40) return fail("40 offres maximum par partenaire.");
        await db.insert(offers).values({ ...values, partnerId: partner.id });
      }
      return Response.json({ ok: true, message: partner.status === "actif" ? "Offre enregistrée." : "Offre enregistrée. Elle sera visible dès la validation de votre profil par l'équipe AfriVoyage." });
    }
    if (body.action === "toggle" || body.action === "delete") {
      const where = and(eq(offers.id, Number(body.id)), eq(offers.partnerId, partner.id));
      const [row] = await db.select({ status: offers.status }).from(offers).where(where).limit(1);
      if (!row) return fail("Offre introuvable.", 404);
      if (body.action === "delete") await db.delete(offers).where(where);
      else await db.update(offers).set({ status: row.status === "actif" ? "inactif" : "actif" }).where(where);
      return Response.json({ ok: true });
    }
    return fail("Action inconnue.");
  } catch (error) {
    return error instanceof BookingError ? fail(error.message, error.status) : fail("Erreur inattendue.", 500);
  }
}
