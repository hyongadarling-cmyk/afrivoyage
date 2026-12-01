import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { agencies, reviews } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Authentification requise." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const agencyId = Number(body.agencyId);
  const rating = Math.max(1, Math.min(5, Number(body.rating ?? 5)));
  const comment = String(body.comment ?? "").trim().slice(0, 600);
  if (!agencyId) return Response.json({ error: "Agence invalide." }, { status: 400 });

  await db.insert(reviews).values({
    agencyId,
    userId: user.id,
    authorName: user.name,
    rating,
    comment: comment || "Voyage conforme.",
    tripId: body.tripId ? Number(body.tripId) : null,
  });

  await db
    .update(agencies)
    .set({
      reviewCount: sql`${agencies.reviewCount} + 1`,
      rating: sql`round(((${agencies.rating} * ${agencies.reviewCount}) + ${rating}) / (${agencies.reviewCount} + 1), 1)`,
      satisfaction: sql`greatest(1, least(100, round(((${agencies.satisfaction} * ${agencies.reviewCount}) + ${rating * 20}) / (${agencies.reviewCount} + 1))))`,
    })
    .where(eq(agencies.id, agencyId));

  return Response.json({ ok: true });
}
