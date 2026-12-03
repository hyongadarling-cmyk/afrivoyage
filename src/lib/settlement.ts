import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { payouts } from "@/db/schema";

/* Reversement aux agences : ce que le voyageur a payé, moins l'assurance (qui n'est pas à l'agence)
   et moins la commission AfriVoyage. L'argent n'est « disponible » qu'une fois le départ passé. */
export type Balance = { available: number; pending: number; paid: number; bookings: number };

export async function allBalances(): Promise<Map<number, Balance>> {
  const rows = (
    await db.execute(sql`
      select a.id as agency_id,
        coalesce(sum(case when t.depart_at < now() then b.total_fcfa - b.insurance_fcfa - b.commission_fcfa end), 0)::int as earned,
        coalesce(sum(case when t.depart_at >= now() then b.total_fcfa - b.insurance_fcfa - b.commission_fcfa end), 0)::int as pending,
        count(b.id)::int as n,
        (select coalesce(sum(amount_fcfa), 0)::int from payouts p where p.agency_id = a.id) as paid
      from agencies a
      left join trips t on t.agency_id = a.id
      left join bookings b on b.trip_id = t.id and b.status in ('confirmed', 'completed')
      group by a.id`)
  ).rows as Array<Record<string, number>>;
  return new Map(rows.map((r) => [Number(r.agency_id), { available: Math.max(0, Number(r.earned) - Number(r.paid)), pending: Number(r.pending), paid: Number(r.paid), bookings: Number(r.n) }]));
}

export async function agencyBalance(agencyId: number): Promise<Balance> {
  return (await allBalances()).get(agencyId) ?? { available: 0, pending: 0, paid: 0, bookings: 0 };
}

export async function agencyPayouts(agencyId: number) {
  return db.select().from(payouts).where(eq(payouts.agencyId, agencyId)).orderBy(desc(payouts.createdAt)).limit(50);
}
