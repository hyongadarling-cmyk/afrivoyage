import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, gt, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import { bookings, cities, tickets, trips } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { ManifestActions } from "@/components/ManifestActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manifeste passagers — Console agence" };

export default async function ManifestPage() {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) redirect("/connexion?mode=agency&next=/agence/manifeste");
  const now = Date.now();
  const list = await db.select().from(trips).where(and(eq(trips.agencyId, user.agencyId), eq(trips.status, "scheduled"), gt(trips.departAt, new Date(now - 6 * 3600_000)), lt(trips.departAt, new Date(now + 7 * 86400_000)))).orderBy(trips.departAt).limit(8);
  const cityRows = await db.select({ id: cities.id, name: cities.name }).from(cities);
  const name = new Map(cityRows.map((c) => [c.id, c.name]));
  const ids = list.map((t) => t.id);
  const pax = ids.length
    ? await db.select({ tripId: tickets.tripId, seat: tickets.seatLabel, name: tickets.passengerName, phone: bookings.passengerPhone }).from(tickets).innerJoin(bookings, eq(bookings.id, tickets.bookingId)).where(and(inArray(tickets.tripId, ids), eq(tickets.status, "valid"))).orderBy(tickets.seatLabel)
    : [];
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <style>{"@media print { header, footer, nav { display: none !important; } }"}</style>
      <Link href="/agence" className="text-sm font-bold text-forest print:hidden">← Console agence</Link>
      <h1 className="font-display text-2xl font-extrabold text-ink">Manifeste passagers</h1>
      <p className="text-sm text-ink-soft print:hidden">Départs des 7 prochains jours. Imprimez la liste avant le départ ou prévenez vos passagers.</p>
      {!list.length && <p className="rounded-2xl bg-sand/60 p-5 text-sm text-ink-soft">Aucun départ programmé dans les 7 prochains jours.</p>}
      {list.map((t) => {
        const rows = pax.filter((p) => p.tripId === t.id);
        return (
          <section key={t.id} className="break-inside-avoid rounded-2xl border border-ink/10 bg-white p-4">
            <h2 className="font-display text-lg font-extrabold text-ink">{name.get(t.originCityId)} → {name.get(t.destCityId)}</h2>
            <p className="text-xs font-semibold text-ink-soft">{t.departAt.toLocaleString("fr-FR", { weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" })} · {rows.length} passager(s)</p>
            {rows.length > 0 ? (
              <table className="mt-3 w-full text-left text-sm">
                <thead><tr className="text-[11px] uppercase text-ink-soft"><th className="py-1">Siège</th><th>Passager</th><th>Téléphone</th></tr></thead>
                <tbody>{rows.map((p, i) => <tr key={i} className="border-t border-ink/10"><td className="py-1.5 font-extrabold">{p.seat}</td><td>{p.name}</td><td>{p.phone ?? "—"}</td></tr>)}</tbody>
              </table>
            ) : <p className="mt-3 text-sm text-ink-soft">Aucun billet vendu pour l&apos;instant.</p>}
            {rows.length > 0 && <ManifestActions tripId={t.id} />}
          </section>
        );
      })}
    </main>
  );
}
