import { and, asc, desc, eq, gt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { agencies, conversations, messages, partners } from "@/db/schema";
import { notifyUser } from "@/lib/notify";

export class ChatError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

type Conv = typeof conversations.$inferSelect;

/* Qui est de l'autre côté ? Le propriétaire de l'hôtel, du restaurant ou de l'agence. */
async function providerOf(conv: Conv): Promise<{ ownerId: number | null; name: string }> {
  if (conv.partnerId) {
    const [p] = await db.select({ ownerId: partners.ownerId, name: partners.name }).from(partners).where(eq(partners.id, conv.partnerId)).limit(1);
    return { ownerId: p?.ownerId ?? null, name: p?.name ?? "Établissement" };
  }
  const [a] = await db.select({ ownerId: agencies.ownerId, name: agencies.name }).from(agencies).where(eq(agencies.id, conv.agencyId ?? 0)).limit(1);
  return { ownerId: a?.ownerId ?? null, name: a?.name ?? "Agence" };
}

export async function getConversationFor(userId: number, id: number) {
  const [conv] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  if (!conv) throw new ChatError("Conversation introuvable.", 404);
  const provider = await providerOf(conv);
  if (conv.userId !== userId && provider.ownerId !== userId) throw new ChatError("Conversation introuvable.", 404);
  const asProvider = conv.userId !== userId;
  let title = provider.name;
  if (asProvider) {
    const r = await db.execute(sql`select name from users where id = ${conv.userId}`);
    title = String((r.rows[0] as { name?: string } | undefined)?.name ?? "Voyageur");
  }
  return { conv, provider, asProvider, title };
}

export async function startConversation(userId: number, kind: "partner" | "agency", ref: string) {
  let partnerId: number | null = null;
  let agencyId: number | null = null;
  if (kind === "partner") {
    const [p] = await db.select({ id: partners.id, ownerId: partners.ownerId, status: partners.status }).from(partners).where(eq(partners.slug, ref)).limit(1);
    if (!p || p.status !== "actif") throw new ChatError("Établissement introuvable.", 404);
    if (p.ownerId === userId) throw new ChatError("C'est votre propre établissement.");
    if (!p.ownerId) throw new ChatError("Cet établissement n'a pas encore de compte pour répondre.", 409);
    partnerId = p.id;
  } else {
    const [a] = await db.select({ id: agencies.id, ownerId: agencies.ownerId }).from(agencies).where(eq(agencies.slug, ref)).limit(1);
    if (!a) throw new ChatError("Agence introuvable.", 404);
    if (a.ownerId === userId) throw new ChatError("C'est votre propre agence.");
    if (!a.ownerId) throw new ChatError("Cette agence n'a pas encore de compte pour répondre.", 409);
    agencyId = a.id;
  }
  const [existing] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.userId, userId), partnerId ? eq(conversations.partnerId, partnerId) : eq(conversations.agencyId, agencyId!)))
    .limit(1);
  if (existing) return existing.id;
  const [created] = await db.insert(conversations).values({ userId, partnerId, agencyId }).returning({ id: conversations.id });
  return created.id;
}

export async function sendMessage(userId: number, conversationId: number, rawBody: string) {
  const body = rawBody.trim().slice(0, 1000);
  if (!body) throw new ChatError("Écrivez un message.");
  const { conv, provider, asProvider } = await getConversationFor(userId, conversationId);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(messages).where(and(eq(messages.senderId, userId), sql`${messages.createdAt} > now() - interval '1 minute'`));
  if (n >= 15) throw new ChatError("Trop de messages à la suite. Patientez une minute.", 429);
  const [last] = await db.select({ senderId: messages.senderId, createdAt: messages.createdAt }).from(messages).where(eq(messages.conversationId, conv.id)).orderBy(desc(messages.id)).limit(1);
  const [msg] = await db.insert(messages).values({ conversationId: conv.id, senderId: userId, body }).returning();
  await db.update(conversations).set({ lastMessageAt: new Date(), lastPreview: body.slice(0, 140) }).where(eq(conversations.id, conv.id));
  /* Une alerte seulement si l'autre n'a pas déjà été prévenu récemment */
  const quiet = !last || last.senderId !== userId || Date.now() - last.createdAt.getTime() > 10 * 60000;
  const target = asProvider ? conv.userId : provider.ownerId;
  if (quiet && target) {
    await notifyUser({ userId: target, title: asProvider ? `Réponse de ${provider.name}` : "Nouveau message", body: body.slice(0, 100), kind: "message" });
  }
  return msg;
}

export async function readMessages(userId: number, conversationId: number, afterId = 0) {
  await getConversationFor(userId, conversationId);
  const rows = await db.select().from(messages).where(and(eq(messages.conversationId, conversationId), gt(messages.id, afterId))).orderBy(asc(messages.id)).limit(200);
  await db.update(messages).set({ readAt: new Date() }).where(and(eq(messages.conversationId, conversationId), ne(messages.senderId, userId), sql`${messages.readAt} is null`));
  return rows;
}

export async function inbox(userId: number) {
  const r = await db.execute(sql`
    select c.id, c.last_preview, c.last_message_at,
      case when c.user_id = ${userId} then coalesce(p.name, a.name) else u.name end as title,
      case when c.user_id = ${userId} then (case when p.id is not null then p.kind else 'agence' end) else 'client' end as role,
      (select count(*) from messages m where m.conversation_id = c.id and m.sender_id <> ${userId} and m.read_at is null)::int as unread
    from conversations c
    left join partners p on p.id = c.partner_id
    left join agencies a on a.id = c.agency_id
    join users u on u.id = c.user_id
    where c.user_id = ${userId} or p.owner_id = ${userId} or a.owner_id = ${userId}
    order by c.last_message_at desc limit 60`);
  return r.rows as Array<{ id: number; last_preview: string; last_message_at: Date; title: string; role: string; unread: number }>;
}

export async function unreadCount(userId: number) {
  const rows = await inbox(userId).catch(() => []);
  return rows.reduce((n, r) => n + Number(r.unread), 0);
}

