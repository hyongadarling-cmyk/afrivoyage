import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { AssistantChat, type Insight } from "@/components/AssistantChat";
import { currentUser } from "@/lib/auth";
import { unreadCount } from "@/lib/chat";
import { fmtDayShort, fmtTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AfriVoyage IA — conseillère de voyage",
  description: "Une assistante qui comprend le français naturel, compare les trajets, les prix et les scores de sécurité, et vous accompagne jusqu'à la réservation.",
};

type Row = { id: number; o: string; d: string; depart_at: Date };

export default async function AssistantPage() {
  const user = await currentUser();
  const memory = user
    ? [
        user.seatPreference ? `Siège préféré : ${user.seatPreference}` : null,
        user.favoriteAgency ? `Agence favorite : ${user.favoriteAgency}` : null,
        user.frequentMember ? "Statut Voyageur fréquent actif" : null,
      ].filter((item): item is string => Boolean(item))
    : [];

  /* Ce que l'IA a « remarqué » : uniquement des faits réels du compte */
  const insights: Insight[] = [];
  if (user) {
    const base = sql`select b.id, co.name as o, cd.name as d, t.depart_at from bookings b join trips t on t.id = b.trip_id join cities co on co.id = t.origin_city_id join cities cd on cd.id = t.dest_city_id where b.user_id = ${user.id}`;
    const [pending, next, unread] = await Promise.all([
      db.execute(sql`${base} and b.status = 'pending' and b.created_at > now() - interval '20 minutes' order by b.created_at desc limit 1`),
      db.execute(sql`${base} and b.status = 'confirmed' and t.status = 'scheduled' and t.depart_at > now() order by t.depart_at limit 1`),
      unreadCount(user.id).catch(() => 0),
    ]);
    const p = pending.rows[0] as Row | undefined;
    const n = next.rows[0] as Row | undefined;
    if (p) insights.push({ text: `Votre réservation ${p.o} → ${p.d} attend le paiement (sièges gardés 20 minutes).`, cta: "Payer", href: `/paiement/${p.id}` });
    if (n) insights.push({ text: `Votre départ ${n.o} → ${n.d} a lieu le ${fmtDayShort(new Date(n.depart_at))} à ${fmtTime(new Date(n.depart_at))}.`, cta: "Voir mon billet", href: "/mes-voyages" });
    if (unread > 0) insights.push({ text: `Vous avez ${unread} message${unread > 1 ? "s" : ""} non lu${unread > 1 ? "s" : ""}.`, cta: "Lire", href: "/messages" });
  }

  return <AssistantChat memory={memory} firstName={user?.name.split(" ")[0]} insights={insights} />;
}
