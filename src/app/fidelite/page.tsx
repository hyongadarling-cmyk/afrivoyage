import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { loyaltyEvents } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { LOYALTY_RULE } from "@/lib/booking";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Afrivoyage Loyalty — vos points" };

export default async function LoyaltyPage() {
  const user = await currentUser();
  const rows = user ? await db.select().from(loyaltyEvents).where(eq(loyaltyEvents.userId, user.id)).orderBy(desc(loyaltyEvents.id)).limit(50) : [];
  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <section className="mt-4 rounded-3xl bg-gradient-to-br from-forest to-moss p-6 text-white shadow-xl shadow-ink/10">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-orange">👑 Afrivoyage Loyalty</p>
        {user ? (
          <>
            <p className="mt-3 text-sm text-white/80">Vos points</p>
            <p className="font-display text-5xl font-extrabold">{user.loyaltyPoints.toLocaleString("fr-FR")} <span className="text-2xl text-orange">pts</span></p>
          </>
        ) : (
          <>
            <p className="mt-3 font-display text-2xl font-extrabold">Voyagez plus, gagnez plus</p>
            <Link href="/connexion?mode=signup&next=/fidelite" className="mt-4 inline-flex rounded-full bg-orange px-5 py-3 text-sm font-extrabold text-ink">Créer un compte</Link>
          </>
        )}
      </section>

      <section className="mt-5 rounded-2xl border border-ink/10 bg-white p-5">
        <h2 className="font-display text-lg font-extrabold text-ink">Comment ça marche</h2>
        <ul className="mt-2 space-y-2 text-sm text-ink-soft">
          <li>🎫 <b className="text-ink">1 point pour {LOYALTY_RULE.fcfaPerPoint} FCFA</b> de billet de bus (l&apos;assurance n&apos;est pas comptée).</li>
          <li>✅ Les points sont crédités <b className="text-ink">après le voyage</b>, quand votre billet QR est scanné à l&apos;embarquement.</li>
          <li>🔒 Le calcul est fait par nos serveurs, la règle est la même pour tout le monde.</li>
          <li>🎁 Les récompenses (réductions, offres) seront annoncées ici avant d&apos;être activées : vos points sont conservés.</li>
        </ul>
      </section>

      {user && (
        <section className="mt-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Historique</h2>
          <ul className="mt-2 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <span><span className="block font-bold text-ink">{r.note ?? r.reason}</span><span className="text-xs text-ink-soft">{new Date(r.createdAt.getTime() + 3600000).toISOString().slice(0, 10)} · réservation n°{r.ref}</span></span>
                <b className="text-forest">+{r.points}</b>
              </li>
            ))}
            {!rows.length && <li className="p-4 text-sm text-ink-soft">Aucun point pour le moment. Votre premier voyage effectué en rapportera.</li>}
          </ul>
        </section>
      )}
    </div>
  );
}
