import { and, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { agencies, agencyMessages, branches } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function guard() {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) return null;
  return { user, agencyId: user.agencyId };
}

const channelKey = (channel: string | null, agencyId: number) => (channel === "agence" ? `agence:${agencyId}` : "reseau");

export async function GET(request: Request) {
  const session = await guard();
  if (!session) return Response.json({ error: "Compte agence requis." }, { status: 401 });
  const { user, agencyId } = session;
  const url = new URL(request.url);
  const key = channelKey(url.searchParams.get("channel"), agencyId);

  const rows = await db
    .select()
    .from(agencyMessages)
    .where(eq(agencyMessages.channel, key))
    .orderBy(desc(agencyMessages.id))
    .limit(60);
  const messages = rows.reverse().map((m) => ({
    id: m.id,
    authorName: m.authorName,
    city: m.city,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    mine: m.agencyId === agencyId && m.userId === user.id,
  }));

  if (url.searchParams.get("summary") !== "1") return Response.json({ messages });

  const result = await db.execute(sql`
    select t.branch_id as "branchId",
      (count(distinct t.id) filter (where t.depart_at >= now() and t.status = 'scheduled'))::int as upcoming,
      coalesce(sum(b.seats_count) filter (where b.status = 'confirmed'), 0)::int as sold,
      coalesce(sum(b.total_fcfa) filter (where b.status = 'confirmed'), 0)::int as revenue
    from trips t left join bookings b on b.trip_id = t.id
    where t.agency_id = ${agencyId}
    group by t.branch_id`);
  const directory = await db
    .select({ id: agencies.id, name: agencies.name, city: agencies.city, initials: agencies.initials, color: agencies.color, rating: agencies.rating })
    .from(agencies)
    .orderBy(desc(agencies.rating))
    .limit(40);
  return Response.json({ messages, summary: { branches: result.rows, directory } });
}

export async function POST(request: Request) {
  const session = await guard();
  if (!session) return Response.json({ error: "Compte agence requis." }, { status: 401 });
  const { user, agencyId } = session;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const text = String(body.text ?? "").trim().slice(0, 1000);
  if (!text) return Response.json({ error: "Écrivez un message." }, { status: 400 });

  const [agency] = await db.select({ name: agencies.name }).from(agencies).where(eq(agencies.id, agencyId)).limit(1);
  const mine = await db.select({ city: branches.city }).from(branches).where(eq(branches.agencyId, agencyId));
  const city = String(body.city ?? "");
  await db.insert(agencyMessages).values({
    agencyId,
    userId: user.id,
    authorName: `${user.name} · ${agency?.name ?? "Agence"}`.slice(0, 140),
    city: mine.some((b) => b.city === city) ? city : null,
    channel: channelKey(String(body.channel ?? ""), agencyId),
    body: text,
  });
  return Response.json({ ok: true });
}
