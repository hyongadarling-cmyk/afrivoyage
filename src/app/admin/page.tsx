import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminLog, agencies, cities, partners } from "@/db/schema";
import { AdminAct, CityForm, PayoutForm } from "@/components/AdminAct";
import { allBalances } from "@/lib/settlement";
import { AdminToggle } from "@/components/AdminToggle";
import { currentUser } from "@/lib/auth";
import { fcfa, fmtDayShort, fmtTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administration — AfriVoyage", robots: { index: false } };

type Row = Record<string, unknown>;
const TABS: Array<[string, string]> = [["apercu", "Aperçu"], ["agences", "Agences"], ["partenaires", "Partenaires"], ["reservations", "Réservations"], ["finances", "Finances"], ["villes", "Villes"], ["journal", "Journal"]];
const card = "rounded-2xl border border-ink/10 bg-white p-4 shadow-sm";
const pill = (text: string, tone: "ok" | "warn" | "bad" | "mute") => (
  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${tone === "ok" ? "bg-forest/10 text-forest" : tone === "warn" ? "bg-orange/15 text-orange" : tone === "bad" ? "bg-danger/10 text-danger" : "bg-ink/5 text-ink-soft"}`}>{text}</span>
);
const VERIF: Record<string, [string, "ok" | "warn" | "bad" | "mute"]> = { verifie: ["Vérifiée", "ok"], en_attente: ["À valider", "warn"], incomplet: ["Dossier incomplet", "mute"], refuse: ["Refusée", "bad"] };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const { tab: rawTab, q: rawQ } = await searchParams;
  const tab = TABS.some(([k]) => k === rawTab) ? String(rawTab) : "apercu";
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 60);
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
    (select count(*) from agencies where subscription_status = 'active')::int as active_agencies,
    (select count(*) from partners where status = 'actif')::int as active_partners,
    (select count(*) from bookings where status in ('confirmed','completed'))::int as bookings,
    (select coalesce(sum(total_fcfa), 0) from bookings where status in ('confirmed','completed'))::int as gross,
    (select coalesce(sum(commission_fcfa), 0) from bookings where status in ('confirmed','completed'))::int as commission,
    (select coalesce(sum(amount), 0) from subscriptions where status = 'active')::int as subs_revenue,
    (select count(*) from agencies where verification_status = 'en_attente')::int as q_agencies,
    (select count(*) from partners where status = 'en attente')::int as q_partners,
    (select count(*) from bookings where created_at > now() - interval '24 hours')::int as bookings_24h,
    (select count(*) from counter_sales where status = 'sold')::int as counter`);
  const s = statsResult.rows[0] as Record<string, number>;
  const queue = s.q_agencies + s.q_partners;

  const content = async () => {
    if (tab === "apercu") {
      const daily = (await db.execute(sql`select to_char(d, 'DD/MM') as day, coalesce(c.n, 0)::int as n from generate_series(current_date - 13, current_date, '1 day') d left join (select created_at::date as day, count(*) n from bookings where status in ('confirmed','completed') group by 1) c on c.day = d::date order by d`)).rows as Row[];
      const max = Math.max(1, ...daily.map((r) => Number(r.n)));
      const cards: Array<[string, string]> = [
        ["Voyageurs", String(s.users)], ["Agences abonnées", `${s.active_agencies} / ${s.agencies}`], ["Partenaires actifs", String(s.active_partners)],
        ["Billets vendus", String(s.bookings)], ["24 dernières heures", `${s.bookings_24h} réservation(s)`], ["Ventes guichet", String(s.counter)],
        ["Volume des ventes", fcfa(s.gross)], ["Commissions billets", fcfa(s.commission)], ["Abonnements", fcfa(s.subs_revenue)],
      ];
      return (
        <>
          {queue > 0 && (
            <div className="mb-4 rounded-2xl border border-orange/40 bg-orange/10 p-4 text-sm font-bold text-ink">
              {queue} dossier(s) attendent votre validation :{" "}
              {s.q_agencies > 0 && <Link href="/admin?tab=agences" className="underline">{s.q_agencies} agence(s)</Link>}
              {s.q_agencies > 0 && s.q_partners > 0 && " · "}
              {s.q_partners > 0 && <Link href="/admin?tab=partenaires" className="underline">{s.q_partners} partenaire(s)</Link>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {cards.map(([label, value]) => (
              <div key={label} className={card}><p className="text-xs font-bold text-ink-soft">{label}</p><p className="mt-1 font-display text-lg font-extrabold text-ink">{value}</p></div>
            ))}
          </div>
          <div className={`${card} mt-4`}>
            <p className="text-sm font-extrabold text-ink">Billets vendus — 14 derniers jours</p>
            <div className="mt-3 flex h-28 items-end gap-1">
              {daily.map((r) => (
                <div key={String(r.day)} className="flex flex-1 flex-col items-center gap-1" title={`${r.day} : ${r.n}`}>
                  <div className="w-full rounded-t bg-forest" style={{ height: `${Math.max(4, (Number(r.n) / max) * 100)}%` }} />
                  <span className="text-[9px] text-ink-soft">{String(r.day).slice(0, 2)}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      );
    }
    if (tab === "agences") {
      const balances = await allBalances();
      const rows = (await db.select().from(agencies).orderBy(asc(agencies.id))).filter((a) => !q || a.name.toLowerCase().includes(q));
      rows.sort((a, b) => Number(b.verificationStatus === "en_attente") - Number(a.verificationStatus === "en_attente"));
      return (
        <div className="space-y-3">
          {rows.map((a) => {
            const [vl, vt] = VERIF[a.verificationStatus] ?? ["—", "mute"];
            return (
              <div key={a.id} className={card}>
                <div className="flex flex-wrap items-center gap-2"><p className="font-extrabold text-ink">{a.name}</p>{pill(vl, vt)}{pill(a.subscriptionStatus === "active" ? "Abonnée" : a.subscriptionStatus, a.subscriptionStatus === "active" ? "ok" : "mute")}</div>
                <p className="mt-1 text-xs text-ink-soft">{a.city ?? "—"}</p>
                {(a.licenseNumber || a.busRegistrations) && (
                  <div className="mt-2 rounded-xl bg-paper p-3 text-xs text-ink">
                    <p><b>Licence :</b> {a.licenseNumber ?? "—"}</p>
                    <p className="mt-1 whitespace-pre-line"><b>Bus :</b> {a.busRegistrations ?? "—"}</p>
                    {a.documentsUrl && <p className="mt-1 break-all"><b>Documents :</b> <a href={a.documentsUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-forest underline">{a.documentsUrl}</a></p>}
                  </div>
                )}
                {a.verificationNote && <p className="mt-2 text-xs font-bold text-danger">Motif : {a.verificationNote}</p>}
                {(() => {
                  const b = balances.get(a.id);
                  return b && (b.bookings > 0 || b.paid > 0) ? (
                    <p className="mt-2 text-xs text-ink-soft">À reverser : <b className="text-ink">{fcfa(b.available)}</b> · départs à venir : {fcfa(b.pending)} · déjà versé : {fcfa(b.paid)}</p>
                  ) : null;
                })()}
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  {(balances.get(a.id)?.available ?? 0) >= 500 && <PayoutForm agencyId={a.id} available={balances.get(a.id)!.available} />}
                  {a.verificationStatus !== "verifie" && a.verificationStatus !== "incomplet" && <AdminAct label="Valider l'agence" tone="ok" body={{ action: "agency-verify", id: a.id, decision: "verifie" }} />}
                  {a.verificationStatus === "en_attente" && <AdminAct label="Refuser" tone="danger" askNote="Motif du refus (visible par l'agence) :" body={{ action: "agency-verify", id: a.id, decision: "refuse" }} />}
                  <AdminToggle action="agency-status" id={a.id} active={a.subscriptionStatus === "active"} />
                </div>
              </div>
            );
          })}
        </div>
      );
    }
    if (tab === "partenaires") {
      const rows = (await db.select().from(partners).orderBy(asc(partners.kind), asc(partners.id))).filter((p) => !q || p.name.toLowerCase().includes(q));
      rows.sort((a, b) => Number(b.status === "en attente") - Number(a.status === "en attente"));
      return (
        <div className="space-y-3">
          {rows.map((p) => (
            <div key={p.id} className={card}>
              <div className="flex flex-wrap items-center gap-2"><p className="font-extrabold text-ink">{p.name}</p>{pill(p.kind, "mute")}{pill(p.status, p.status === "actif" ? "ok" : p.status === "en attente" ? "warn" : "bad")}</div>
              <p className="mt-1 text-xs text-ink-soft">{p.contactName ?? "—"} · {p.contactPhone ?? "—"} · commission {p.commissionPct} %</p>
              {p.verificationNote && <p className="mt-2 text-xs font-bold text-danger">Motif : {p.verificationNote}</p>}
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <Link href={`/partenaires/${p.slug}`} className="inline-flex h-9 items-center rounded-full border border-ink/15 px-4 text-xs font-extrabold text-ink">Voir la page</Link>
                {p.status === "en attente" ? (
                  <>
                    <AdminAct label="Publier" tone="ok" body={{ action: "partner-verify", id: p.id, decision: "actif" }} />
                    <AdminAct label="Refuser" tone="danger" askNote="Motif du refus :" body={{ action: "partner-verify", id: p.id, decision: "refuse" }} />
                  </>
                ) : (
                  <AdminToggle action="partner-status" id={p.id} active={p.status === "actif"} />
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }
    if (tab === "reservations") {
      const rows = (await db.execute(sql`select b.ref, b.status, b.total_fcfa, b.created_at, u.name as traveler, co.name as o, cd.name as d, t.depart_at, a.name as agency from bookings b join users u on u.id = b.user_id join trips t on t.id = b.trip_id join cities co on co.id = t.origin_city_id join cities cd on cd.id = t.dest_city_id join agencies a on a.id = t.agency_id order by b.created_at desc limit 40`)).rows as Row[];
      return (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={String(r.ref)} className={`${card} flex items-center justify-between gap-3`}>
              <div className="min-w-0"><p className="truncate text-sm font-extrabold text-ink">{String(r.o)} → {String(r.d)} · {String(r.agency)}</p><p className="truncate text-xs text-ink-soft">{String(r.ref)} · {String(r.traveler)} · {fmtDayShort(new Date(String(r.depart_at)))} {fmtTime(new Date(String(r.depart_at)))}</p></div>
              <div className="shrink-0 text-right"><p className="text-sm font-extrabold text-ink">{fcfa(Number(r.total_fcfa))}</p>{pill(String(r.status), r.status === "confirmed" || r.status === "completed" ? "ok" : r.status === "pending" ? "warn" : "mute")}</div>
            </div>
          ))}
          {!rows.length && <p className="text-sm text-ink-soft">Aucune réservation pour le moment.</p>}
        </div>
      );
    }
    if (tab === "finances") {
      const rows = (await db.execute(sql`select id, owner_kind, owner_name, plan, amount, status, method, transaction_ref, started_at from subscriptions order by started_at desc limit 50`)).rows as Row[];
      return (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={String(r.id)} className={`${card} flex items-center justify-between gap-3`}>
              <div className="min-w-0"><p className="truncate text-sm font-extrabold text-ink">{String(r.owner_name ?? r.owner_kind)} · {String(r.plan)}</p><p className="truncate text-xs text-ink-soft">{String(r.method)} · {String(r.transaction_ref)}</p></div>
              <div className="flex shrink-0 items-center gap-2"><div className="text-right"><p className="text-sm font-extrabold text-ink">{fcfa(Number(r.amount))}</p>{pill(String(r.status), r.status === "active" ? "ok" : "warn")}</div>
                {r.status !== "active" && <AdminAct label="Activer" tone="ok" body={{ action: "subscription-activate", id: Number(r.id) }} />}</div>
            </div>
          ))}
          {!rows.length && <p className="text-sm text-ink-soft">Aucun abonnement.</p>}
        </div>
      );
    }
    if (tab === "journal") {
      const logs = await db.select().from(adminLog).orderBy(desc(adminLog.id)).limit(80);
      return (
        <ul className="divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white text-sm">
          {logs.map((l) => (
            <li key={l.id} className="p-3"><p className="font-bold text-ink">{l.action} · {l.target}</p><p className="text-xs text-ink-soft">{new Date(l.createdAt.getTime() + 3600000).toISOString().slice(0, 16).replace("T", " ")} · admin n°{l.adminId}{l.detail ? ` · ${l.detail}` : ""}</p></li>
          ))}
          {!logs.length && <li className="p-4 text-ink-soft">Aucune opération enregistrée pour le moment.</li>}
        </ul>
      );
    }
    const cityRows = await db.select().from(cities).orderBy(asc(cities.region), asc(cities.name));
    return (
      <div className={card}>
        <p className="text-sm font-extrabold text-ink">{cityRows.length} villes · 10 régions</p>
        <CityForm />
        <ul className="mt-3 grid grid-cols-2 gap-1 text-xs text-ink md:grid-cols-3">{cityRows.map((c) => <li key={c.id}><b>{c.name}</b> <span className="text-ink-soft">{c.region}</span></li>)}</ul>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">Administration</h1>
      <nav className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
        {TABS.map(([key, label]) => (
          <Link key={key} href={`/admin?tab=${key}`} className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-extrabold ${tab === key ? "bg-ink text-white" : "border border-ink/15 text-ink"}`}>
            {label}
            {((key === "agences" && s.q_agencies > 0) || (key === "partenaires" && s.q_partners > 0)) && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-orange" />}
          </Link>
        ))}
      </nav>
      {(tab === "agences" || tab === "partenaires") && (
        <form action="/admin" className="mt-3"><input type="hidden" name="tab" value={tab} /><input name="q" defaultValue={rawQ ?? ""} placeholder="Rechercher par nom…" className="h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm" /></form>
      )}
      <div className="mt-4">{await content()}</div>
    </div>
  );
}
