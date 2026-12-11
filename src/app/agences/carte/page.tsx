import type { Metadata } from "next";
import { db } from "@/db";
import { branches, neighborhoods } from "@/db/schema";
import { agencyRanking } from "@/lib/data";
import { branchPos, cityCoords } from "@/lib/geo";
import { AgencyExplorer, type ExplorerAgency } from "@/components/AgencyExplorer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Voir une agence — AfriVoyage", description: "Trouvez une agence de voyage sur la carte : villes, guichets, itinéraire." };

export default async function AgencyMapPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 60);
  const [agencies, allBranches, hoods] = await Promise.all([agencyRanking(), db.select().from(branches), db.select().from(neighborhoods)]);
  const items: ExplorerAgency[] = [];
  for (const a of agencies) {
    if (a.subscriptionStatus === "suspendu") continue;
    const mine = allBranches.filter((b) => b.agencyId === a.id);
    const points = mine.flatMap((b) => { const p = branchPos(b, hoods); return p ? [{ ...p, label: `${b.zone}, ${b.city}` }] : []; });
    const cities = Array.from(new Set([...(a.city ? [a.city] : []), ...mine.map((b) => b.city)]));
    let approx = false;
    if (!points.length) {
      for (const c of cities) { const cc = cityCoords(c); if (cc) { points.push({ lat: cc[0], lng: cc[1], label: c }); approx = true; break; } }
    }
    items.push({ slug: a.slug, name: a.name, rating: a.rating, reviews: a.reviewCount, rank: a.monthlyRank, cities, approx, points });
  }
  return (
    <div>
      <div className="mx-auto max-w-3xl px-4 pt-5">
        <h1 className="font-display text-2xl font-extrabold text-ink">Voir une agence</h1>
        <p className="text-sm text-ink-soft">Cherchez une agence, touchez-la sur la carte ou dans la liste, puis ouvrez sa fiche.</p>
      </div>
      <AgencyExplorer agencies={items} initialQuery={q} hoods={hoods.filter((h) => h.lat != null && h.lng != null).map((h) => ({ name: h.name, city: h.city, lat: h.lat as number, lng: h.lng as number }))} />
    </div>
  );
}
