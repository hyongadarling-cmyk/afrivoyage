import { and, desc, eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { partners, type TripStop } from "@/db/schema";

export type EnRoute = {
  from: string;
  to: string;
  arriveAt: Date;
  nextStop: { name: string; kind: TripStop["kind"]; inMin: number; durationMin: number } | null;
  restaurants: Array<{ slug: string; name: string; city: string; stopServed: string | null; priceFromFcfa: number }>;
  hotels: Array<{ slug: string; name: string; rating: number; priceFromFcfa: number }>;
};

const norm = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* Voyage en cours du passager : départ passé, arrivée pas encore atteinte (estimation par l'horaire, sans GPS du bus) */
export async function enRouteFor(userId: number): Promise<EnRoute | null> {
  const res = await db.execute(sql`select co.name as o, cd.name as d, t.depart_at, t.arrive_at, t.stops from bookings b join trips t on t.id = b.trip_id join cities co on co.id = t.origin_city_id join cities cd on cd.id = t.dest_city_id where b.user_id = ${userId} and b.status = 'confirmed' and t.status <> 'cancelled' and t.depart_at <= now() and t.arrive_at >= now() order by t.depart_at desc limit 1`);
  const row = res.rows[0] as { o: string; d: string; depart_at: string | Date; arrive_at: string | Date; stops: TripStop[] | null } | undefined;
  if (!row) return null;
  const depart = new Date(row.depart_at).getTime();
  const elapsedMin = Math.floor((Date.now() - depart) / 60000);
  const stops = (row.stops ?? []) as TripStop[];
  const next = stops.find((s) => s.etaMin + s.durationMin > elapsedMin);
  const nextStop = next ? { name: next.name, kind: next.kind, inMin: Math.max(0, next.etaMin - elapsedMin), durationMin: next.durationMin } : null;

  const eateries = await db.select({ slug: partners.slug, name: partners.name, city: partners.city, stopServed: partners.stopServed, priceFromFcfa: partners.priceFromFcfa })
    .from(partners).where(and(eq(partners.kind, "restaurant"), eq(partners.status, "actif"))).orderBy(desc(partners.rating)).limit(60);
  const words = nextStop ? norm(nextStop.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !["relais", "routier", "escale", "technique", "chez"].includes(w)) : [];
  const matching = eateries.filter((r) => r.stopServed && words.some((w) => norm(r.stopServed ?? "").includes(w)));
  const onRoute = eateries.filter((r) => r.stopServed);
  const restaurants = (matching.length ? matching : onRoute).slice(0, 3);

  const hotels = await db.select({ slug: partners.slug, name: partners.name, rating: partners.rating, priceFromFcfa: partners.priceFromFcfa })
    .from(partners).where(and(eq(partners.kind, "hotel"), eq(partners.status, "actif"), eq(partners.city, row.d))).orderBy(desc(partners.rating)).limit(3);

  return { from: row.o, to: row.d, arriveAt: new Date(row.arrive_at), nextStop, restaurants, hotels };
}
