import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connexion requise." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { action?: string; subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; endpoint?: string };
  if (body.action === "unsubscribe" && body.endpoint) {
    await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, user.id), eq(pushSubscriptions.endpoint, body.endpoint)));
    return Response.json({ ok: true });
  }
  const sub = body.subscription;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys.auth || sub.endpoint.length > 1000 || !sub.endpoint.startsWith("https://")) return Response.json({ error: "Abonnement invalide." }, { status: 400 });
  await db.insert(pushSubscriptions).values({ userId: user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth }).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
  return Response.json({ ok: true });
}
