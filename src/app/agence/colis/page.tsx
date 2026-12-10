import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, gt, and } from "drizzle-orm";
import { db } from "@/db";
import { cities, parcels, trips } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { ParcelsManager } from "@/components/ParcelsManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Colis — Console agence" };

export default async function AgencyParcelsPage() {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) redirect("/connexion?mode=agency&next=/agence/colis");
  const cityRows = await db.select({ id: cities.id, name: cities.name }).from(cities);
  const name = new Map(cityRows.map((c) => [c.id, c.name]));
  const upcoming = await db.select().from(trips).where(and(eq(trips.agencyId, user.agencyId), gt(trips.departAt, new Date(Date.now() - 6 * 3600_000)), eq(trips.status, "scheduled"))).orderBy(trips.departAt).limit(20);
  const label = (t: (typeof upcoming)[number]) => `${name.get(t.originCityId)} → ${name.get(t.destCityId)} · ${t.departAt.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  const tripLabels = new Map(upcoming.map((t) => [t.id, label(t)]));
  let rows: Array<typeof parcels.$inferSelect> = [];
  let missing = false;
  try { rows = await db.select().from(parcels).where(eq(parcels.agencyId, user.agencyId)).orderBy(desc(parcels.createdAt)).limit(40); } catch { missing = true; }
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <Link href="/agence" className="text-sm font-bold text-forest">← Console agence</Link>
      <h1 className="font-display text-2xl font-extrabold text-ink">Colis par bus</h1>
      <p className="text-sm text-ink-soft">Chaque colis reçoit un code de suivi. Le client le consulte sur la page « Suivre un colis ».</p>
      {missing ? (
        <p className="rounded-2xl bg-orange/15 p-4 text-sm font-bold text-ink">La table des colis n&apos;est pas encore créée : exécutez le fichier drizzle/0005_parcels.sql dans Supabase.</p>
      ) : (
        <ParcelsManager
          trips={upcoming.map((t) => ({ id: t.id, label: label(t) }))}
          parcels={rows.map((p) => ({ id: p.id, code: p.code, receiverName: p.receiverName, receiverPhone: p.receiverPhone, description: p.description, priceFcfa: p.priceFcfa, status: p.status, tripLabel: p.tripId ? tripLabels.get(p.tripId) ?? null : null }))}
        />
      )}
    </main>
  );
}
