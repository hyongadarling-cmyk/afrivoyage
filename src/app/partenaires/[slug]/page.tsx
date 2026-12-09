import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ShareButton } from "@/components/ShareButton";
import { ContactButton } from "@/components/ContactButton";
import { PartnerGallery } from "@/components/PartnerGallery";
import { ReadMore } from "@/components/ReadMore";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { favorites } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { getPartnerBySlug } from "@/lib/partners";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

const AMENITY: Record<string, string> = { wifi: "Wi-Fi", clim: "Climatisation", petitDejeuner: "Petit-déjeuner", parking: "Parking gardé", plage: "Accès plage", navette: "Navette gare", restaurant: "Restaurant", salle: "Salle de réunion", guide: "Guide randonnée", toilettes: "Toilettes", eau: "Eau", boutique: "Boutique" };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const partner = await getPartnerBySlug((await params).slug);
  return { title: partner && partner.status === "actif" ? `${partner.name} — AfriVoyage` : "AfriVoyage" };
}

export default async function PartnerPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!PARTNERS) notFound();
  const partner = await getPartnerBySlug((await params).slug);
  if (!partner) notFound();
  const user = await currentUser();
  const canPreview = user && (user.role === "admin" || user.id === partner.ownerId);
  if (partner.status !== "actif" && !canPreview) notFound();

  const isFavorite = user ? (await db.select({ id: favorites.id }).from(favorites).where(and(eq(favorites.userId, user.id), eq(favorites.kind, "partner"), eq(favorites.ref, partner.slug))).limit(1)).length > 0 : false;
  const hotel = partner.kind === "hotel";
  const organizer = partner.kind === "organisateur";
  const listPath = organizer ? "/offres" : hotel ? "/hotels" : "/restaurants";
  const cover = partner.coverUrl ?? partner.image ?? (hotel ? "/images/hotel.webp" : "/images/restaurant.webp");
  const offers = partner.offers ?? [];

  const images = [cover, ...(partner.gallery ?? [])].filter((x): x is string => Boolean(x));
  const describe = partner.description ?? partner.blurb;

  return (
    <div className="pb-32">
      {/* La photo occupe tout le haut de l'écran : on masque l'en-tête du site sur cette page */}
      <style>{"header.sticky{display:none}"}</style>

      <PartnerGallery images={images} name={partner.name}>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <Link href={listPath} aria-label="Retour" className="grid h-11 w-11 place-items-center rounded-full bg-ink/55 text-white backdrop-blur-md">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
          </Link>
          <div className="flex gap-2">
            <FavoriteButton kind="partner" refId={partner.slug} initial={isFavorite} />
            <ShareButton title={partner.name} />
          </div>
        </div>
      </PartnerGallery>

      <div className="relative z-10 mx-auto -mt-4 max-w-3xl rounded-t-3xl bg-paper px-4 pt-5">
        {partner.status !== "actif" && <p className="mb-3 rounded-xl bg-orange/15 p-3 text-xs font-bold text-ink">Aperçu : cette page n&apos;est pas encore publiée (statut « {partner.status} »).</p>}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold leading-tight text-ink">{partner.name}</h1>
            <p className="mt-1 text-sm text-ink-soft">📍 {partner.city}{partner.address ? ` · ${partner.address}` : ""}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-sm font-extrabold text-ink"><span className="text-orange">★</span> {partner.rating.toFixed(1)}</p>
            <p className="text-[11px] text-ink-soft">{partner.reviewCount} avis</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-extrabold">
          <span className="rounded-full bg-forest px-3 py-1 text-white">{organizer ? "Organisateur" : hotel ? "Hôtel" : "Restaurant"}</span>
          {partner.capacity > 0 && <span className="rounded-full bg-sand px-3 py-1 text-ink">{partner.capacity} {hotel ? "chambres" : "couverts"}</span>}
          {partner.openingHours && <span className="rounded-full bg-sand px-3 py-1 text-ink">🕒 {partner.openingHours}</span>}
        </div>

        {describe && (
          <section className="mt-5 border-t border-ink/10 pt-4">
            <h2 className="font-display text-lg font-extrabold text-ink">Description</h2>
            <ReadMore text={describe} />
          </section>
        )}

        {partner.amenities.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">{partner.amenities.map((a) => <span key={a} className="rounded-full bg-clay/60 px-3 py-1 text-xs font-bold text-ink-soft">{AMENITY[a] ?? a}</span>)}</div>
        )}

        {offers.length > 0 && (
          <section className="mt-5 border-t border-ink/10 pt-4">
            <h2 className="font-display text-lg font-extrabold text-ink">{hotel ? "Chambres" : "Menu"}</h2>
            <ul className="mt-2 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
              {offers.map((offer, i) => (
                <li key={i} className="flex items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="text-sm font-extrabold text-ink">{offer.name}</p>{offer.note && <p className="text-xs text-ink-soft">{offer.note}</p>}</div><p className="shrink-0 text-sm font-extrabold text-forest">{fcfa(offer.priceFcfa)}</p></li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-5 border-t border-ink/10 pt-4">
          <h2 className="font-display text-lg font-extrabold text-ink">Infos pratiques</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
            {partner.stopServed && <li>🚌 Arrêt desservi sur la route : <b className="text-ink">{partner.stopServed}</b></li>}
            {partner.contactPhone && <li>📞 <a href={`tel:${partner.contactPhone.replace(/\s/g, "")}`} className="font-bold text-forest underline">{partner.contactPhone}</a></li>}
            <li>✅ Réservation confirmée uniquement après acceptation de l&apos;établissement.</li>
          </ul>
        </section>
      </div>

      {partner.status === "actif" && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 shrink-0">
              <p className="text-[11px] font-semibold text-ink-soft">{organizer ? "Organisateur vérifié" : hotel ? "Prix de la chambre" : "À partir de"}</p>
              <p className="font-display text-lg font-extrabold leading-tight text-ink">{organizer ? partner.city : fcfa(partner.priceFromFcfa)}{hotel && <span className="text-xs font-semibold text-ink-soft"> / nuit</span>}</p>
            </div>
            <ContactButton kind="partner" refId={partner.slug} label="" className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-forest text-lg text-forest" />
            <Link href={organizer ? `/offres?partner=${partner.slug}` : `${listPath}?reserve=${partner.slug}`} className="flex h-12 flex-1 items-center justify-center rounded-full bg-orange font-display text-sm font-extrabold text-ink">
              {organizer ? "Voir les offres" : hotel ? "Réserver" : "Commander"}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
