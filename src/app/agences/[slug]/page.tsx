import { and, desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { agencies, branches, favorites, neighborhoods, reviews, vehicles } from "@/db/schema";
import { MapView } from "@/components/MapView";
import { branchPos, cityCoords, directionsUrl } from "@/lib/geo";
import { ContactButton } from "@/components/ContactButton";
import { FavoriteButton } from "@/components/FavoriteButton";
import { getAgencyProfile } from "@/lib/agencyProfile";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const tel = (v: string) => v.replace(/[^\d+]/g, "");

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [a] = await db.select({ name: agencies.name, tagline: agencies.tagline }).from(agencies).where(eq(agencies.slug, slug)).limit(1);
  return { title: a ? `${a.name} — fiche agence` : "Agence", description: a?.tagline ?? undefined };
}

export default async function AgencyFichePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [a] = await db.select().from(agencies).where(eq(agencies.slug, slug)).limit(1);
  if (!a) notFound();
  const [p, guichets, fleet, routes, user, latestReviews] = await Promise.all([
    getAgencyProfile(a.id),
    db.select().from(branches).where(eq(branches.agencyId, a.id)).orderBy(branches.city, branches.zone),
    db.select().from(vehicles).where(eq(vehicles.agencyId, a.id)),
    db.execute(sql`select co.name as o, cd.name as d, min(t.price_fcfa) as price, count(*)::int as n from trips t join cities co on co.id = t.origin_city_id join cities cd on cd.id = t.dest_city_id where t.agency_id = ${a.id} and t.depart_at > now() and t.status <> 'cancelled' group by co.name, cd.name order by n desc limit 6`),
    currentUser(),
    db.select().from(reviews).where(eq(reviews.agencyId, a.id)).orderBy(desc(reviews.createdAt)).limit(5),
  ]);
  const isFavorite = user ? (await db.select({ id: favorites.id }).from(favorites).where(and(eq(favorites.userId, user.id), eq(favorites.kind, "agency"), eq(favorites.ref, a.slug))).limit(1)).length > 0 : false;
  const hoods = guichets.length ? await db.select().from(neighborhoods).catch(() => []) : [];
  const mapPts = guichets.map((g) => ({ g, pos: branchPos(g, hoods) })).filter((x): x is { g: (typeof guichets)[number]; pos: { lat: number; lng: number } } => x.pos !== null);
  const motherId = ([...guichets].sort((x, y) => x.id - y.id).find((g) => g.isMain) ?? [...guichets].sort((x, y) => x.id - y.id)[0])?.id;
  const cityFallback = mapPts.length === 0 && a.city ? cityCoords(a.city) : null;
  const routeRows = routes.rows as Array<{ o: string; d: string; price: number; n: number }>;
  const cities = Array.from(new Set(guichets.map((g) => g.city)));
  const rated = a.reviewCount > 0;
  const strengths = [
    a.certified ? "Agence certifiée AfriVoyage" : null,
    "Billet QR et réservation en ligne",
    "Paiement par Mobile Money",
    fleet.length ? `${fleet.length} véhicule${fleet.length > 1 ? "s" : ""} enregistré${fleet.length > 1 ? "s" : ""}` : null,
    cities.length ? `Guichets à ${cities.slice(0, 4).join(", ")}` : null,
    rated && a.safety >= 85 ? `Sécurité notée ${a.safety}/100` : null,
  ].filter((x): x is string => Boolean(x));
  const figures: Array<[string, string]> = [
    rated ? [`${a.rating.toFixed(1)} / 5`, `${a.reviewCount} avis voyageurs`] : null,
    fleet.length ? [String(fleet.length), "véhicules"] : null,
    guichets.length ? [String(guichets.length), `guichet${guichets.length > 1 ? "s" : ""} · ${cities.length} ville${cities.length > 1 ? "s" : ""}`] : null,
    p?.foundedYear ? [String(new Date().getFullYear() - p.foundedYear), `an${new Date().getFullYear() - p.foundedYear > 1 ? "s" : ""} d'expérience`] : null,
  ].filter((x): x is [string, string] => Boolean(x));
  const isOwner = user?.role === "agency" && user.agencyId === a.id;

  return (
    <main className="pb-24">
      <section className="relative bg-forest text-white">
        {a.coverUrl && <img src={a.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="relative mx-auto flex max-w-4xl items-center gap-4 px-4 py-8">
          <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white shadow-lg">
            {p?.logoUrl ? <img src={p.logoUrl} alt={`Logo ${a.name}`} className="h-full w-full object-contain" /> : <span className="font-display text-2xl font-extrabold" style={{ color: a.color }}>{a.initials}</span>}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{a.name}</h1>
            {a.tagline && <p className="mt-1 text-sm text-white/80">{a.tagline}</p>}
            <p className="mt-2 flex flex-wrap gap-2 text-[11px] font-extrabold">
              {a.certified && <span className="rounded-full bg-gold px-2.5 py-1 text-ink">✓ Certifiée</span>}
              {a.city && <span className="rounded-full bg-white/15 px-2.5 py-1">📍 {a.city}</span>}
            </p>
          </div>
          <FavoriteButton kind="agency" refId={a.slug} initial={isFavorite} />
        </div>
      </section>

      <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
        {isOwner && <Link href="/agence/profil" className="block rounded-xl bg-orange/15 p-3 text-center text-sm font-extrabold text-ink">Modifier ma fiche</Link>}

        {a.description && (
          <section className="rounded-2xl border border-ink/10 bg-white p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Présentation</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{a.description}</p>
            {p?.services?.length ? <div className="mt-3 flex flex-wrap gap-2">{p.services.map((s) => <span key={s} className="rounded-full bg-sand px-3 py-1 text-xs font-bold text-ink">{s}</span>)}</div> : null}
          </section>
        )}

        <section className="rounded-2xl border border-ink/10 bg-white p-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Points forts</h2>
          <ul className="mt-3 space-y-2 text-sm">{strengths.map((s) => <li key={s} className="flex gap-2"><span className="text-forest">✔</span>{s}</li>)}</ul>
        </section>

        {routeRows.length > 0 && (
          <section>
            <h2 className="font-display text-lg font-extrabold text-ink">Trajets phares</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {routeRows.map((r) => (
                <Link key={`${r.o}-${r.d}`} href={`/recherche?from=${encodeURIComponent(r.o)}&to=${encodeURIComponent(r.d)}&agence=${a.slug}`} className="card-lift rounded-2xl bg-forest p-4 text-white">
                  <p className="font-display text-base font-extrabold">{r.o} → {r.d}</p>
                  <p className="mt-1 text-lg font-extrabold text-gold">dès {fcfa(Number(r.price))}</p>
                  <p className="text-[11px] text-white/70">{r.n} départ{r.n > 1 ? "s" : ""} à venir</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {figures.length > 0 && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {figures.map(([v, l]) => <div key={l} className="rounded-2xl border border-ink/10 bg-white p-4 text-center"><p className="font-display text-xl font-extrabold text-forest">{v}</p><p className="text-[11px] font-bold text-ink-soft">{l}</p></div>)}
          </section>
        )}

        {fleet.length > 0 && (
          <section className="rounded-2xl border border-ink/10 bg-white p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Flotte</h2>
            <ul className="mt-3 divide-y divide-ink/10 text-sm">
              {fleet.map((v) => <li key={v.id} className="flex justify-between gap-3 py-2"><span className="font-bold">{v.label}</span><span className="text-ink-soft">{v.category} · {v.capacity} places</span></li>)}
            </ul>
          </section>
        )}

        {guichets.length > 0 && (() => {
          const sorted = [...guichets].sort((x, y) => x.id - y.id);
          const mother = sorted.find((g) => g.isMain) ?? sorted[0];
          const subs = sorted.filter((g) => g.id !== mother.id);
          const byCity = new Map<string, typeof subs>();
          subs.forEach((g) => byCity.set(g.city, [...(byCity.get(g.city) ?? []), g]));
          return (
            <section className="rounded-2xl border border-ink/10 bg-white p-5">
              <h2 className="font-display text-lg font-extrabold text-ink">Où prendre mon billet</h2>
              <div className="mt-3 rounded-xl border border-gold/60 bg-gold/10 p-3 text-xs">
                <p className="font-extrabold text-ink"><span className="mr-1.5 rounded-full bg-gold px-2 py-0.5 text-[10px] uppercase">★ Agence mère</span>{mother.city} · {mother.zone}</p>
                <p className="mt-1 text-ink-soft">{[mother.address, mother.hours, mother.phone].filter(Boolean).join(" · ")}</p>
              </div>
              {subs.length > 0 && <p className="mt-4 text-[11px] font-extrabold uppercase tracking-wide text-ink-soft">{subs.length} sous-agence{subs.length > 1 ? "s" : ""} · {byCity.size} ville{byCity.size > 1 ? "s" : ""}</p>}
              {[...byCity.entries()].map(([city, rows]) => (
                <div key={city} className="mt-2">
                  <p className="text-xs font-extrabold text-ink">{city}</p>
                  <div className="mt-1 space-y-2">
                    {rows.map((g) => (
                      <div key={g.id} className="rounded-xl bg-sand/60 p-3 text-xs">
                        <p className="font-extrabold text-ink">📍 {g.zone}</p>
                        <p className="mt-0.5 text-ink-soft">{[g.address, g.hours, g.phone].filter(Boolean).join(" · ")}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          );
        })()}

        {(mapPts.length > 0 || cityFallback) && (
          <section className="rounded-2xl border border-ink/10 bg-white p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Où nous trouver</h2>
            <div className="mt-3"><MapView markers={mapPts.length ? mapPts.map((x) => ({ ...x.pos, main: x.g.id === motherId, label: `${x.g.id === motherId ? "Agence mère" : "Sous-agence"} · ${x.g.zone}, ${x.g.city}` })) : cityFallback ? [{ lat: cityFallback[0], lng: cityFallback[1], label: `${a.name} · ${a.city}` }] : []} height={260} hoods={hoods.filter((h) => h.lat != null && h.lng != null).map((h) => ({ name: h.name, lat: h.lat as number, lng: h.lng as number }))} /></div>
            {mapPts.length === 0 && <p className="mt-2 text-xs text-ink-soft">Position approximative (centre-ville) : l&apos;agence n&apos;a pas encore indiqué son emplacement exact.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {mapPts.slice(0, 4).map((x) => <a key={x.g.id} href={directionsUrl(x.pos.lat, x.pos.lng)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-forest px-3 py-1.5 text-xs font-extrabold text-forest">Itinéraire · {x.g.id === motherId ? "agence mère" : x.g.zone}</a>)}
            </div>
          </section>
        )}

        {latestReviews.length > 0 && (
          <section className="rounded-2xl border border-ink/10 bg-white p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Avis des voyageurs</h2>
            <ul className="mt-3 divide-y divide-ink/10">
              {latestReviews.map((r) => (
                <li key={r.id} className="py-3 text-sm">
                  <p className="flex items-center justify-between gap-2"><span className="font-extrabold text-ink">{r.authorName}</span><span className="text-xs font-extrabold text-gold">{"★".repeat(Math.max(1, Math.min(5, r.rating)))}<span className="text-ink/20">{"★".repeat(5 - Math.max(1, Math.min(5, r.rating)))}</span></span></p>
                  {r.comment && <p className="mt-1 text-ink-soft">{r.comment}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-2xl border border-ink/10 bg-white p-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Contact</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {p?.phone && <li>📞 <a className="font-bold text-forest underline" href={`tel:${tel(p.phone)}`}>{p.phone}</a></li>}
            {p?.whatsapp && <li>💬 <a className="font-bold text-forest underline" href={`https://wa.me/${tel(p.whatsapp).replace("+", "")}`}>WhatsApp {p.whatsapp}</a></li>}
            {p?.email && <li>✉️ <a className="font-bold text-forest underline" href={`mailto:${p.email}`}>{p.email}</a></li>}
            {p?.website && <li>🌐 {p.website}</li>}
            {p?.address && <li>🏢 {p.address}</li>}
            {!p && <li className="text-ink-soft">Cette agence n&apos;a pas encore complété ses coordonnées.</li>}
          </ul>
          {!isOwner && <div className="mt-4"><ContactButton kind="agency" refId={a.slug} label="Écrire à l'agence" /></div>}
        </section>

        <Link href={`/recherche?agence=${a.slug}${a.city ? `&from=${encodeURIComponent(a.city)}` : ""}`} className="block rounded-full bg-orange py-3.5 text-center text-sm font-extrabold text-white">Voir les départs de {a.name}</Link>
      </div>
    </main>
  );
}
