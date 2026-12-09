import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactButton } from "@/components/ContactButton";
import { OfferRequest } from "@/components/OfferRequest";
import { currentUser } from "@/lib/auth";
import { OFFER_TYPES, getOffer } from "@/lib/offers";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const o = await getOffer(Number((await params).id));
  return { title: o && o.status === "actif" ? `${o.title} — AfriVoyage` : "AfriVoyage" };
}

export default async function OfferPage({ params }: { params: Promise<{ id: string }> }) {
  if (!PARTNERS) notFound();
  const offer = await getOffer(Number((await params).id));
  if (!offer) notFound();
  const user = await currentUser();
  const canPreview = user && (user.role === "admin" || user.id === offer.partnerOwnerId);
  if ((offer.status !== "actif" || offer.partnerStatus !== "actif") && !canPreview) notFound();
  const meta = OFFER_TYPES[offer.type as keyof typeof OFFER_TYPES];
  const lines = (t: string | null) => (t ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  return (
    <div className="pb-10">
      <style>{"@media (max-width:1023px){header.sticky{display:none}}"}</style>
      <div className="relative h-[42vh] min-h-[260px] bg-gradient-to-br from-forest to-moss">
        {offer.hasCover && <img src={`/api/offers/${offer.id}/cover`} alt={offer.title} className="h-full w-full object-cover" />}
        <span className="absolute inset-0 bg-gradient-to-b from-ink/50 via-transparent to-ink/30" />
        <Link href="/offres" aria-label="Retour" className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-full bg-ink/55 text-white backdrop-blur-md">←</Link>
      </div>
      <div className="relative z-10 mx-auto -mt-5 max-w-3xl rounded-t-3xl bg-paper px-4 pt-5">
        <span className="rounded-full bg-orange px-3 py-1 text-[11px] font-extrabold text-ink">{meta?.emoji} {meta?.label ?? offer.type}</span>
        <h1 className="mt-2 font-display text-2xl font-extrabold leading-tight text-ink">{offer.title}</h1>
        <p className="mt-1 text-sm text-ink-soft">📍 {offer.city}{offer.duration ? ` · ⏱ ${offer.duration}` : ""}{offer.capacity ? ` · 👥 jusqu'à ${offer.capacity}` : ""}</p>
        <p className="mt-1 text-sm text-ink-soft">Proposé par <Link href={`/partenaires/${offer.partnerSlug}`} className="font-extrabold text-forest">{offer.partnerName}</Link></p>
        {(offer.status !== "actif" || offer.partnerStatus !== "actif") && <p className="mt-3 rounded-xl bg-orange/15 p-3 text-xs font-bold text-ink">Aperçu : cette offre n&apos;est pas encore publiée.</p>}
        <p className="mt-4 font-display text-3xl font-extrabold text-forest">{fcfa(offer.priceFcfa)}<span className="text-sm font-semibold text-ink-soft"> / {offer.unit}</span></p>
        {offer.description && <section className="mt-5 border-t border-ink/10 pt-4"><h2 className="font-display text-lg font-extrabold text-ink">Description</h2><p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{offer.description}</p></section>}
        {(lines(offer.included).length > 0 || lines(offer.excluded).length > 0) && (
          <section className="mt-5 grid gap-4 border-t border-ink/10 pt-4 sm:grid-cols-2">
            {lines(offer.included).length > 0 && <div><h2 className="font-display text-base font-extrabold text-ink">Inclus</h2><ul className="mt-2 space-y-1 text-sm text-ink-soft">{lines(offer.included).map((l) => <li key={l}>✅ {l}</li>)}</ul></div>}
            {lines(offer.excluded).length > 0 && <div><h2 className="font-display text-base font-extrabold text-ink">Non inclus</h2><ul className="mt-2 space-y-1 text-sm text-ink-soft">{lines(offer.excluded).map((l) => <li key={l}>➖ {l}</li>)}</ul></div>}
          </section>
        )}
        <section className="mt-6 rounded-3xl border border-ink/10 bg-sand/60 p-4">
          <h2 className="font-display text-lg font-extrabold text-ink">Faire une demande</h2>
          <p className="text-xs text-ink-soft">Aucun paiement maintenant. Le partenaire accepte ou refuse, vous êtes prévenu dans l&apos;application.</p>
          <OfferRequest offerId={offer.id} unit={offer.unit} price={offer.priceFcfa} maxPeople={offer.capacity ?? 50} signedIn={Boolean(user)} defaultName={user?.name ?? ""} defaultPhone={user?.phone ?? ""} own={user?.id === offer.partnerOwnerId} />
          <div className="mt-3"><ContactButton kind="partner" refId={offer.partnerSlug} label="Poser une question" /></div>
        </section>
      </div>
    </div>
  );
}
