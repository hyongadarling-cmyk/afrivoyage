import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PartnerLogo } from "@/components/Logos";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ShareButton } from "@/components/ShareButton";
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
  const partner = await getPartnerBySlug((await params).slug);
  if (!partner) notFound();
  const user = await currentUser();
  const canPreview = user && (user.role === "admin" || user.id === partner.ownerId);
  if (partner.status !== "actif" && !canPreview) notFound();

  const isFavorite = user ? (await db.select({ id: favorites.id }).from(favorites).where(and(eq(favorites.userId, user.id), eq(favorites.kind, "partner"), eq(favorites.ref, partner.slug))).limit(1)).length > 0 : false;
  const hotel = partner.kind === "hotel";
  const listPath = hotel ? "/hotels" : "/restaurants";
  const cover = partner.coverUrl ?? partner.image ?? (hotel ? "/images/hotel.webp" : "/images/douala.webp");
  const offers = partner.offers ?? [];
  const stats: Array<[string, string]> = [
    [partner.rating.toFixed(1), "note"],
    [String(partner.reviewCount), "avis"],
    [String(partner.capacity), hotel ? "chambres" : "couverts"],
    [fcfa(partner.priceFromFcfa), hotel ? "la nuit, dès" : "panier moyen"],
  ];

  return (
    <div className="pb-28">
      {/* La bannière occupe tout le haut de l'écran : on masque l'en-tête du site sur cette page */}
      <style>{"header.sticky{display:none}"}</style>

      <div className="relative h-[46vh] min-h-[300px] w-full overflow-hidden bg-forest">
        {cover && <img src={cover} alt={partner.name} className="h-full w-full object-cover" />}
        <span className="absolute inset-0 bg-gradient-to-b from-ink/55 via-transparent to-paper" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <Link href={listPath} aria-label="Retour" className="grid h-11 w-11 place-items-center rounded-full bg-ink/55 text-white backdrop-blur-md">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
          </Link>
          <div className="flex gap-2">
            <FavoriteButton kind="partner" refId={partner.slug} initial={isFavorite} />
            <ShareButton title={partner.name} />
          </div>
        </div>
      </div>

      <div className="relative mx-auto -mt-16 max-w-3xl px-4">
        <div className="flex items-end gap-4">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-4 border-paper bg-white shadow-lg">
            {partner.logoUrl ? <img src={partner.logoUrl} alt="" className="h-full w-full object-cover" /> : <PartnerLogo kind={partner.kind} className="h-full w-full p-3" color={hotel ? "#116530" : "#FF6E00"} />}
          </div>
          <div className="min-w-0 pb-1">
            <span className="inline-flex rounded-full bg-forest px-3 py-1 text-[11px] font-extrabold text-white">{hotel ? "Hôtel" : "Restaurant"}{partner.plan !== "partenaire" ? ` · ${partner.plan}` : ""}</span>
            <h1 className="mt-1 font-display text-2xl font-extrabold leading-tight text-ink">{partner.name}</h1>
            <p className="text-sm text-ink-soft">📍 {partner.city}{partner.address ? ` · ${partner.address}` : ""}</p>
          </div>
        </div>
        {partner.status !== "actif" && <p className="mt-3 rounded-xl bg-orange/15 p-3 text-xs font-bold text-ink">Aperçu : cette page n&apos;est pas encore publiée (statut « {partner.status} »).</p>}

        <div className="mt-5 grid grid-cols-4 divide-x divide-ink/10 rounded-2xl border border-forest/30 bg-white p-3 text-center">
          {stats.map(([value, label]) => (
            <div key={label} className="px-1"><p className="truncate font-display text-base font-extrabold text-ink">{value}</p><p className="text-[11px] text-ink-soft">{label}</p></div>
          ))}
        </div>

        {(partner.description || partner.blurb) && (
          <section className="mt-6"><h2 className="font-display text-lg font-extrabold text-ink">À propos</h2><p className="mt-2 text-sm leading-relaxed text-ink-soft">{partner.description ?? partner.blurb}</p></section>
        )}

        {offers.length > 0 && (
          <section className="mt-6">
            <h2 className="font-display text-lg font-extrabold text-ink">{hotel ? "Chambres" : "Menu"}</h2>
            <ul className="mt-2 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
              {offers.map((offer, i) => (
                <li key={i} className="flex items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="text-sm font-extrabold text-ink">{offer.name}</p>{offer.note && <p className="text-xs text-ink-soft">{offer.note}</p>}</div><p className="shrink-0 text-sm font-extrabold text-forest">{fcfa(offer.priceFcfa)}</p></li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-6">
          <h2 className="font-display text-lg font-extrabold text-ink">Infos pratiques</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
            {partner.openingHours && <li>🕒 {partner.openingHours}</li>}
            {partner.stopServed && <li>🚌 Arrêt desservi sur la route : <b className="text-ink">{partner.stopServed}</b></li>}
            {partner.contactPhone && <li>📞 <a href={`tel:${partner.contactPhone.replace(/\s/g, "")}`} className="font-bold text-forest underline">{partner.contactPhone}</a></li>}
          </ul>
          {partner.amenities.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">{partner.amenities.map((a) => <span key={a} className="rounded-full bg-clay/60 px-3 py-1 text-xs font-bold text-ink-soft">{AMENITY[a] ?? a}</span>)}</div>
          )}
        </section>
      </div>

      {partner.status === "actif" && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <Link href={`${listPath}?reserve=${partner.slug}`} className="mx-auto flex h-12 max-w-3xl items-center justify-center rounded-full bg-orange font-display text-sm font-extrabold text-white">
            {hotel ? "Réserver" : "Commander"} · dès {fcfa(partner.priceFromFcfa)}
          </Link>
        </div>
      )}
    </div>
  );
}
