import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { listCities } from "@/lib/data";
import { cityImage } from "@/lib/media";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Destinations — AfriVoyage", description: "Villes et régions du Cameroun desservies par nos agences." };

export default async function DestinationsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().toLowerCase().slice(0, 60);
  const [cities, prices] = await Promise.all([
    listCities(),
    db.execute(sql`select c.name, min(t.price_fcfa)::int as price from trips t join cities c on c.id = t.dest_city_id join agencies a on a.id = t.agency_id where t.status = 'scheduled' and t.depart_at > now() and a.verification_status = 'verifie' and a.subscription_status <> 'suspendu' group by c.name`),
  ]);
  const priceBy = new Map((prices.rows as Array<{ name: string; price: number }>).map((r) => [r.name, r.price]));
  const list = cities.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.region ?? "").toLowerCase().includes(q));
  const regions = [...new Set(list.map((c) => c.region ?? "Autres"))].sort();
  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">Destinations</h1>
      <form className="mt-3"><input name="q" defaultValue={q} placeholder="Ville ou région…" className="h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm" /></form>
      {!list.length && <p className="mt-6 rounded-2xl bg-sand p-5 text-sm text-ink-soft">Aucune destination ne correspond à « {q} ». Les villes sont ajoutées au fur et à mesure que les agences ouvrent leurs lignes.</p>}
      {regions.map((region) => (
        <section key={region} className="mt-6">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">{region}</h2>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {list.filter((c) => (c.region ?? "Autres") === region).map((c) => (
              <Link key={c.id} href={`/recherche?to=${encodeURIComponent(c.name)}`} className="group relative h-40 overflow-hidden rounded-2xl bg-forest">
                <img src={cityImage(c.name)} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-ink/85 via-transparent to-transparent" />
                <span className="absolute inset-x-3 bottom-3 text-white"><span className="block font-display text-base font-extrabold">{c.name}</span><span className="block text-xs font-bold text-white/90">{priceBy.get(c.name) ? `Bus dès ${fcfa(priceBy.get(c.name)!)}` : "Départs bientôt"}</span></span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
