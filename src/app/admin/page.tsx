import type { Metadata } from "next";
import Link from "next/link";
import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { agencies, partners } from "@/db/schema";
import { AdminToggle } from "@/components/AdminToggle";
import { currentUser } from "@/lib/auth";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administration — AfriVoyage", robots: { index: false } };

export default async function AdminPage() {
  const user = await currentUser();
  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Espace administrateur</h1>
        <p className="mt-3 text-sm text-ink-soft">Cette page est réservée à l&apos;administrateur d&apos;AfriVoyage.</p>
        {user ? (
          <p className="mt-4 rounded-2xl bg-danger/10 p-3 text-sm font-bold text-danger">Le compte {user.email} n&apos;est pas administrateur.</p>
        ) : (
          <Link href="/connexion?next=/admin" className="mt-6 inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-white">Se connecter</Link>
        )}
      </div>
    );
  }

  const statsResult = await db.execute(sql`select
    (select count(*) from users)::int as users,
    (select count(*) from agencies)::int as agencies,
    (select count(*) from partners)::int as partners,
    (select count(*) from bookings where status = 'confirmed')::int as bookings,
    (select coalesce(sum(total_fcfa), 0) from bookings where status = 'confirmed')::int as gross,
    (select coalesce(sum(commission_fcfa), 0) from bookings where status = 'confirmed')::int as commission,
    (select coalesce(sum(amount), 0) from subscriptions where status = 'active')::int as subs_revenue,
    (select count(*) from agencies where subscription_status = 'active')::int as active_agencies,
    (select count(*) from partners where status = 'actif')::int as active_partners`);
  const s = statsResult.rows[0] as Record<string, number>;
  const agencyRows = await db.select().from(agencies).orderBy(asc(agencies.id));
  const partnerRows = await db.select().from(partners).orderBy(asc(partners.kind), asc(partners.id));

  const cards: Array<[string, string]> = [
    ["Voyageurs inscrits", String(s.users)],
    ["Agences", `${s.active_agencies} / ${s.agencies} abonnées`],
    ["Partenaires", `${s.active_partners} / ${s.partners} actifs`],
    ["Billets confirmés", String(s.bookings)],
    ["Ventes de billets", fcfa(s.gross)],
    ["Commissions", fcfa(s.commission)],
    ["Abonnements actifs", fcfa(s.subs_revenue)],
  ];

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold text-ink">Tableau de bord administrateur</h1>
      <p className="mt-1 text-sm text-ink-soft">Agences : 50 000 FCFA / mois · Partenaires (hôtels et restaurants) : 40 000 FCFA / mois.</p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-2xl border border-ink/10 bg-paper p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">{label}</p>
            <p className="mt-1 truncate font-display text-lg font-extrabold text-forest">{value}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 font-display text-xl font-extrabold text-ink">Agences</h2>
      <div className="mt-3 space-y-2">
        {agencyRows.map((a) => (
          <div key={a.id} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-paper p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xs font-extrabold text-white" style={{ backgroundColor: a.color }}>{a.initials}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-ink">{a.name}</p>
              <p className="truncate text-xs text-ink-soft">
                {a.city ?? "—"} · abonnement {a.subscriptionStatus}
                {a.subscriptionRenewalAt ? ` · jusqu'au ${a.subscriptionRenewalAt.toLocaleDateString("fr-FR")}` : ""}
              </p>
            </div>
            <AdminToggle action="agency-status" id={a.id} active={a.subscriptionStatus === "active"} />
          </div>
        ))}
      </div>

      <h2 className="mt-10 font-display text-xl font-extrabold text-ink">Hôtels et restaurants partenaires</h2>
      <div className="mt-3 space-y-2">
        {partnerRows.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-paper p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-clay text-lg">{p.kind === "hotel" ? "🏨" : "🍽️"}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-ink">{p.name}</p>
              <p className="truncate text-xs text-ink-soft">{p.kind === "hotel" ? "Hôtel" : "Restaurant"} · {p.city} · {p.status}</p>
            </div>
            <AdminToggle action="partner-status" id={p.id} active={p.status === "actif"} />
          </div>
        ))}
      </div>
    </div>
  );
}
