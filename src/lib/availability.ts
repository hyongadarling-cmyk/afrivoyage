import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { blockedDates } from "@/db/schema";

/* true si l'un des jours [startDay, startDay + nights[ tombe dans une période bloquée */
export async function isBlocked(partnerId: number, startDay: string, nights = 1): Promise<string | null> {
  const start = new Date(`${startDay}T12:00:00Z`);
  const last = new Date(start.getTime() + Math.max(1, nights) * 86400000 - 86400000).toISOString().slice(0, 10);
  const [hit] = await db
    .select({ reason: blockedDates.reason, fromDay: blockedDates.fromDay, toDay: blockedDates.toDay })
    .from(blockedDates)
    .where(and(eq(blockedDates.partnerId, partnerId), lte(blockedDates.fromDay, last), gte(blockedDates.toDay, startDay)))
    .limit(1);
  return hit ? `${hit.fromDay === hit.toDay ? hit.fromDay : `${hit.fromDay} au ${hit.toDay}`}${hit.reason ? ` (${hit.reason})` : ""}` : null;
}

export async function blockedOf(partnerId: number) {
  return db.select().from(blockedDates).where(and(eq(blockedDates.partnerId, partnerId), gte(blockedDates.toDay, new Date().toISOString().slice(0, 10)))).orderBy(asc(blockedDates.fromDay)).limit(60);
}
