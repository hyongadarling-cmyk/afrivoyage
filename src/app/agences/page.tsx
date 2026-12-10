import type { Metadata } from "next";
import Link from "next/link";
import { ContactButton } from "@/components/ContactButton";
import { Stars } from "@/components/Shared";
import { NearMe } from "@/components/NearMe";
import { db } from "@/db";
import { neighborhoods } from "@/db/schema";
import { agencyCoverage, agencyRanking } from "@/lib/data";
import { AGENCY_PLANS } from "@/lib/subscriptions";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agences de voyage & abonnements — AfriVoyage",
  description:
    "Classement mensuel des agences de transport : ponctualité, sécurité et satisfaction. Abonnement pour les agences de voyage.",
};

type Params = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const norm = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLng - aLng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export default async function AgencesPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const [allAgencies, coverage, hoods] = await Promise.all([agencyRanking(), agencyCoverage(), db.select().from(neighborhoods)]);
  const hoodPos = new Map(hoods.filter((h) => h.lat != null && h.lng != null).map((h) => [`${norm(h.city)}|${norm(h.name)}`, { lat: h.lat as number, lng: h.lng as number }]));
  const posOf = (b: { city: string; zone: string; lat: number | null; lng: number | null }) =>
    b.lat != null && b.lng != null ? { lat: b.lat, lng: b.lng } : hoodPos.get(`${norm(b.city)}|${norm(b.zone)}`) ?? null;

  const allBranches = [...coverage.values()].flat();
  const cityNames = Array.from(new Set(allBranches.map((b) => b.city))).sort((a, b) => a.localeCompare(b, "fr"));
  const lat = Number(one(sp.lat));
  const lng = Number(one(sp.lng));
  const gps = one(sp.lat) !== "" && one(sp.lng) !== "" && Number.isFinite(lat) && Number.isFinite(lng);
  let ville = cityNames.find((c) => norm(c) === norm(one(sp.ville))) ?? "";
  let nearestKm: number | null = null;
  if (gps) {
    let best = Infinity;
    for (const b of allBranches) {
      const pos = posOf(b);
      if (!pos) continue;
      const d = km(lat, lng, pos.lat, pos.lng);
      if (d < best) { best = d; if (!one(sp.ville)) ville = b.city; }
    }
    if (best < Infinity) nearestKm = Math.round(best);
  }
  const distTo = (b: { city: string; zone: string; lat: number | null; lng: number | null }) => {
    if (!gps) return null;
    const pos = posOf(b);
    return pos ? Math.round(km(lat, lng, pos.lat, pos.lng)) : null;
  };
  const agencies = ville
    ? allAgencies.filter((a) => (coverage.get(a.id) ?? []).some((b) => b.city === ville))
    : allAgencies;

  return (
    <div>
      <section className="rounded-b-[2rem] bg-gradient-to-br from-forest to-moss text-sand lg:rounded-none">
        <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-14">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">Classement du mois</p>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-paper sm:text-5xl">
            Les agences qui voyagent à l&apos;heure et en sécurité
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-sand/70">
            Classement basé sur la ponctualité, la sécurité et la satisfaction réelle des passagers.
          </p>
          <div className="mt-5"><NearMe /></div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">Choisissez votre ville de départ</p>
        <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href="/agences" className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold ${!ville ? "bg-forest text-white" : "bg-sand text-ink-soft"}`}>Toutes</Link>
          {cityNames.map((c) => (
            <Link key={c} href={`/agences?ville=${encodeURIComponent(c)}`} className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold ${c === ville ? "bg-forest text-white" : "bg-sand text-ink-soft"}`}>{c}</Link>
          ))}
        </div>
        {ville ? (
          <p className="mt-3 text-sm text-ink-soft">
            {agencies.length} agence{agencies.length > 1 ? "s" : ""} à <b>{ville}</b>
            {gps && nearestKm != null ? ` · guichet le plus proche à environ ${nearestKm} km (positions approximatives)` : ""}. Choisissez-en une pour voir ses départs.
          </p>
        ) : gps ? (
          <p className="mt-3 text-sm text-ink-soft">Nous n&apos;avons pas pu situer un guichet près de vous : choisissez votre ville ci-dessus.</p>
        ) : null}
      </section>

      <section className="mx-auto max-w-[1240px] px-4 pb-12 sm:px-6">
        {agencies.length === 0 ? <p className="py-8 text-center text-sm text-ink-soft">Aucune agence dans cette ville pour l&apos;instant.</p> : null}
        <div className="grid gap-5 md:grid-cols-2">
          {[...agencies].sort((a, b) => {
            if (!ville || !gps) return 0;
            const best = (id: number) => Math.min(...(coverage.get(id) ?? []).filter((x) => x.city === ville).map((x) => distTo(x) ?? 9999), 9999);
            return best(a.id) - best(b.id);
          }).map((agency) => {
            const branches = coverage.get(agency.id) ?? [];
            const cities = Array.from(new Set(branches.map((b) => b.city)));
            return (
              <article key={agency.id} id={agency.slug} className="card-lift scroll-mt-24 rounded-3xl border border-ink/10 bg-paper p-5">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-xl font-display text-sm font-extrabold text-white"
                    style={{ backgroundColor: agency.color }}
                  >
                    {agency.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-lg font-extrabold text-ink">{agency.name}</h2>
                    <Stars value={agency.rating} count={agency.reviewCount} />
                  </div>
                  {agency.monthlyRank ? (
                    <span className="rounded-full bg-orange/10 px-3 py-1 text-xs font-extrabold text-orange">
                      #{agency.monthlyRank}
                    </span>
                  ) : null}
                </div>
                {agency.tagline ? <p className="mt-3 text-sm text-ink/70">{agency.tagline}</p> : null}
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-sand/60 p-2">
                    <dt className="text-ink/60">Ponctualité</dt>
                    <dd className="mt-1 font-extrabold text-forest">{agency.punctuality}%</dd>
                  </div>
                  <div className="rounded-xl bg-sand/60 p-2">
                    <dt className="text-ink/60">Sécurité</dt>
                    <dd className="mt-1 font-extrabold text-forest">{agency.safety}%</dd>
                  </div>
                  <div className="rounded-xl bg-sand/60 p-2">
                    <dt className="text-ink/60">Satisfaction</dt>
                    <dd className="mt-1 font-extrabold text-forest">{agency.satisfaction}%</dd>
                  </div>
                </dl>
                {agency.certified && <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-forest/10 px-3 py-1 text-[11px] font-extrabold text-forest">✔ Agence vérifiée</p>}
                {ville ? (
                  <div className="mt-4 space-y-2">
                    {branches.filter((b) => b.city === ville).map((b) => (
                      <div key={b.id} className="rounded-xl bg-sand/60 p-3 text-xs">
                        <p className="font-extrabold text-ink">📍 {b.zone}{distTo(b) != null ? ` · ~${distTo(b)} km` : ""}</p>
                        <p className="mt-0.5 text-ink-soft">{[b.address, b.hours, b.phone].filter(Boolean).join(" · ")}</p>
                      </div>
                    ))}
                    <Link href={`/agences/${agency.slug}`} className="mr-2 inline-flex rounded-full border border-forest px-4 py-2 text-xs font-extrabold text-forest">Voir la fiche</Link>
                    <Link href={`/recherche?from=${encodeURIComponent(ville)}&to=${encodeURIComponent(ville === "Douala" ? "Yaoundé" : "Douala")}&agence=${agency.slug}`} className="inline-flex rounded-full bg-orange px-4 py-2 text-xs font-extrabold text-white">Prendre un billet avec {agency.name}</Link>
                  </div>
                ) : cities.length ? (
                  <div className="mt-4 space-y-2">
                    {cities.map((city) => (
                      <div key={city} className="text-xs">
                        <p className="font-extrabold text-ink">📍 {city}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {Array.from(new Set(branches.filter((b) => b.city === city).map((b) => b.zone))).map((zone) => (
                            <span key={zone} className="rounded-full bg-sand px-2.5 py-1 font-bold text-ink-soft">{zone}</span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-3"><Link href={`/agences/${agency.slug}`} className="text-xs font-extrabold text-forest underline">Voir la fiche</Link><ContactButton kind="agency" refId={agency.slug} label="Contacter l'agence" /></div>
              </article>
            );
          })}
        </div>
      </section>

      <section id="abonnements" className="scroll-mt-24 border-t border-ink/10 bg-sand/40">
        <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6">
          <h2 className="font-display text-3xl font-extrabold text-ink">Vous gérez une agence de voyage ?</h2>
          <p className="mt-2 max-w-2xl text-sm text-ink/70">Publiez vos trajets, validez les billets par QR et gagnez en visibilité.</p>
          <div className="mx-auto mt-8 grid max-w-md gap-5">
            {AGENCY_PLANS.map((plan) => (
              <div
                key={plan.key}
                className={`rounded-2xl border p-6 ${plan.highlight ? "border-orange bg-paper shadow-lg" : "border-ink/10 bg-paper"}`}
              >
                <h3 className="font-display text-xl font-extrabold text-ink">{plan.name}</h3>
                <p className="mt-2 text-2xl font-extrabold text-forest">
                  {plan.priceFcfa === 0 ? "Gratuit" : fcfa(plan.priceFcfa)}
                  <span className="ml-1 text-xs font-bold text-ink/50">{plan.priceFcfa === 0 ? "" : plan.period}</span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-ink/75">
                  {plan.perks.map((perk) => (
                    <li key={perk}>• {perk}</li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href="/connexion?mode=agency&next=/agence" className="inline-flex rounded-full bg-orange px-4 py-2 text-xs font-extrabold text-white">Inscrire mon agence</Link>
                  <Link href="/agence" className="inline-flex rounded-full border border-forest px-4 py-2 text-xs font-extrabold text-forest">Gérer mon agence</Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
