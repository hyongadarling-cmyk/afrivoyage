import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import { cities, trips } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { PositionSharer } from "@/components/PositionSharer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Suivi du bus — Console agence" };

export default async function TrackingPage() {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) redirect("/connexion?mode=agency&next=/agence/suivi");
  const now = Date.now();
  const list = await db.select().from(trips).where(and(eq(trips.agencyId, user.agencyId), gt(trips.departAt, new Date(now - 12 * 3600_000)), lt(trips.departAt, new Date(now + 24 * 3600_000)))).orderBy(trips.departAt).limit(12);
  const cityRows = await db.select({ id: cities.id, name: cities.name }).from(cities);
  const name = new Map(cityRows.map((c) => [c.id, c.name]));
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <Link href="/agence" className="text-sm font-bold text-forest">← Console agence</Link>
      <h1 className="font-display text-2xl font-extrabold text-ink">Suivi du bus en direct</h1>
      <p className="text-sm text-ink-soft">Le chauffeur ouvre cette page sur son téléphone, choisit le départ et partage sa position. Les voyageurs voient le bus sur la carte du trajet.</p>
      {!list.length ? <p className="rounded-2xl bg-sand/60 p-5 text-sm text-ink-soft">Aucun départ dans les prochaines 24 heures.</p> : (
        <PositionSharer trips={list.map((t) => ({ id: t.id, label: `${name.get(t.originCityId)} → ${name.get(t.destCityId)} · ${t.departAt.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}` }))} />
      )}
    </main>
  );
}
