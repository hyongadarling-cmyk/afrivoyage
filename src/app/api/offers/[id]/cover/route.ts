import { eq } from "drizzle-orm";
import { db } from "@/db";
import { offers } from "@/db/schema";

export const dynamic = "force-dynamic";

/* Les photos sont stockées compressées en base ; cette route les sert avec un cache navigateur. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const [row] = await db.select({ cover: offers.cover }).from(offers).where(eq(offers.id, Number((await params).id))).limit(1);
  if (!row?.cover) return new Response("Not found", { status: 404 });
  if (row.cover.startsWith("https://")) return Response.redirect(row.cover, 302);
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(row.cover);
  if (!m) return new Response("Bad image", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), { headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } });
}
