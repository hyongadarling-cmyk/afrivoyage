import { notFound } from "next/navigation";
import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { listCities } from "@/lib/data";
import { OFFER_TYPES, isOfferType, listOffers } from "@/lib/offers";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Activités, circuits, logements et transports — AfriVoyage", description: "Excursions, voyages organisés, appartements meublés et transports proposés par des partenaires vérifiés." };

export default async function OffersPage({ searchParams }: { searchParams: Promise<{ type?: string; city?: string; q?: string; partner?: string }> }) {
  if (!PARTNERS) notFound();
  const sp = await searchParams;
  const type = isOfferType(sp.type) ? sp.type : undefined;
  const [rows, cities] = await Promise.all([listOffers({ type, city: sp.city, q: sp.q?.slice(0, 60), partnerSlug: sp.partner }), listCities()]);
  const href = (t?: string) => `/offres?${new URLSearchParams({ ...(t ? { type: t } : {}), ...(sp.city ? { city: sp.city } : {}) }).toString()}`;
  return (
    <div className="pb-10">
      <section className="rounded-b-[2rem] bg-gradient-to-br from-forest to-moss px-4 pb-8 pt-8 text-white lg:rounded-none">
        <div className="mx-auto max-w-5xl">
          <h1 className="font-display text-3xl font-extrabold">{type ? OFFER_TYPES[type].label : "Toutes les offres"}</h1>
          <p className="mt-1 text-sm text-white/80">Proposées par des partenaires vérifiés. Le partenaire confirme chaque demande avant qu&apos;elle soit validée.</p>
          <form className="mt-4 flex gap-2">
            {type && <input type="hidden" name="type" value={type} />}
            <input name="q" defaultValue={sp.q} placeholder="Rechercher…" className="h-12 min-w-0 flex-1 rounded-full bg-white px-4 text-sm text-ink outline-none" />
            <select name="city" defaultValue={sp.city ?? ""} className="h-12 rounded-full bg-white px-3 text-sm font-bold text-ink">
              <option value="">Toutes les villes</option>
              {cities.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
            <button className="h-12 rounded-full bg-orange px-5 text-sm font-extrabold text-ink">OK</button>
          </form>
        </div>
      </section>
      <div className="mx-auto max-w-5xl px-4">
        <nav className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
          <Link href={href()} className={`shrink-0 rounded-full px-4 py-2 text-sm font-extrabold ${!type ? "bg-ink text-white" : "border border-ink/15 text-ink"}`}>Tout</Link>
          {(Object.keys(OFFER_TYPES) as Array<keyof typeof OFFER_TYPES>).map((t) => (
            <Link key={t} href={href(t)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-extrabold ${type === t ? "bg-ink text-white" : "border border-ink/15 text-ink"}`}>{OFFER_TYPES[t].emoji} {OFFER_TYPES[t].label}</Link>
          ))}
        </nav>
        {rows.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-ink/10 bg-white p-8 text-center">
            <p className="text-4xl">🧭</p>
            <p className="mt-3 font-display text-lg font-extrabold text-ink">Pas encore d&apos;offre ici</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">Les offres arrivent au fur et à mesure que les partenaires publient. Vous êtes guide, loueur, propriétaire d&apos;appartement ou organisateur de circuits ?</p>
            <Link href="/offres/proposer" className="mt-4 inline-flex rounded-full bg-orange px-5 py-3 text-sm font-extrabold text-ink">Proposer mes offres</Link>
          </div>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((o) => (
              <li key={o.id}>
                <Link href={`/offres/${o.id}`} className="group block overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="relative h-44 bg-gradient-to-br from-forest to-moss">
                    {o.hasCover ? <img src={`/api/offers/${o.id}/cover`} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" /> : <span className="grid h-full place-items-center text-5xl">{OFFER_TYPES[o.type as keyof typeof OFFER_TYPES]?.emoji ?? "🧭"}</span>}
                    <span className="absolute left-3 top-3 rounded-full bg-orange px-3 py-1 text-[11px] font-extrabold text-ink">{OFFER_TYPES[o.type as keyof typeof OFFER_TYPES]?.label ?? o.type}</span>
                  </div>
                  <div className="p-4">
                    <p className="font-display text-lg font-extrabold leading-tight text-ink">{o.title}</p>
                    <p className="mt-1 text-xs text-ink-soft">📍 {o.city} · {o.partnerName}{o.duration ? ` · ${o.duration}` : ""}</p>
                    <p className="mt-3 font-display text-lg font-extrabold text-forest">{fcfa(o.priceFcfa)}<span className="text-xs font-semibold text-ink-soft"> / {o.unit}</span></p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-center text-xs text-ink-soft">Vous organisez des activités ou des circuits ? <Link href="/offres/proposer" className="font-extrabold text-forest underline">Proposer mes offres</Link></p>
      </div>
    </div>
  );
}
