import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { favorites } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour enregistrer des favoris." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = body.kind === "agency" ? "agency" : body.kind === "partner" ? "partner" : null;
  const ref = String(body.ref ?? "").trim().slice(0, 160);
  if (!kind || !ref) return Response.json({ error: "Favori invalide." }, { status: 400 });
  const where = and(eq(favorites.userId, user.id), eq(favorites.kind, kind), eq(favorites.ref, ref));
  const [existing] = await db.select({ id: favorites.id }).from(favorites).where(where).limit(1);
  if (existing) {
    await db.delete(favorites).where(where);
    return Response.json({ ok: true, favorite: false });
  }
  await db.insert(favorites).values({ userId: user.id, kind, ref });
  return Response.json({ ok: true, favorite: true });
}
