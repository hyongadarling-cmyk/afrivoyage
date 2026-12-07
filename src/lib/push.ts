import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";

/* Notifications push gratuites. Actives seulement si les clés VAPID existent. */
export function pushEnabled(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

type WebPush = typeof import("web-push");
let client: WebPush | null = null;

/* Chargement à la demande : le module est en CommonJS, l'import par défaut échoue au build avec Turbopack */
async function getClient(): Promise<WebPush> {
  if (client) return client;
  const mod = (await import("web-push")) as unknown as { default?: WebPush } & WebPush;
  const wp = (mod.default ?? mod) as WebPush;
  wp.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:contact@afrivoyage.app", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  client = wp;
  return wp;
}

export async function sendPush(userId: number, payload: { title: string; body: string; url?: string }): Promise<number> {
  if (!pushEnabled()) return 0;
  const webpush = await getClient();
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)).limit(10);
  let sent = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify({ ...payload, body: payload.body.slice(0, 160) }), { TTL: 3600 });
        sent += 1;
      } catch (error) {
        const code = (error as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, sub.endpoint)).catch(() => null);
      }
    }),
  );
  return sent;
}
