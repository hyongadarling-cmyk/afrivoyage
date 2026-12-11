import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { favorites } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour enregistrer des favoris." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = body.kind === "agency" ? "agency" : null;
  const ref = String(body.ref ?? "").trim().slice(0, 160);
  if (!kind || !ref) return Response.json({ error: "Favori invalide." }, { status: 400 });
  try {
  const where = and(eq(favorites.userId, user.id), eq(favorites.kind, kind), eq(favorites.ref, ref));
  const [existing] = await db.select({ id: favorites.id }).from(favorites).where(where).limit(1);
  if (existing) {
    await db.delete(favorites).where(where);
    return Response.json({ ok: true, favorite: false });
  }
  await db.insert(favorites).values({ userId: user.id, kind, ref });
  return Response.json({ ok: true, favorite: true });
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    const code = err.cause?.code ?? err.code ?? "?";
    return Response.json({ error: code === "42P01" ? "La table favorites n'existe pas : exécutez drizzle/0007_favoris_messages.sql dans Supabase." : `Favori indisponible [${code}].` }, { status: 503 });
  }
}
