import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tripPositions } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const [row] = await db.select().from(tripPositions).where(eq(tripPositions.tripId, Number(id))).limit(1);
    if (!row || Date.now() - row.updatedAt.getTime() > 30 * 60_000) return Response.json({ live: false });
    return Response.json({ live: true, lat: row.lat, lng: row.lng, updatedAt: row.updatedAt.toISOString() });
  } catch {
    return Response.json({ live: false });
  }
}
