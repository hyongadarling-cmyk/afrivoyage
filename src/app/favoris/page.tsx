import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { agencies, favorites } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mes favoris — AfriVoyage", robots: { index: false } };

export default async function FavoritesPage() {
  const user = await currentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Mes favoris</h1>
        <p className="mt-3 text-sm text-ink-soft">Connectez-vous pour retrouver vos agences préférées.</p>
        <Link href="/connexion?next=/favoris" className="mt-6 inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-white">Se connecter</Link>
      </div>
    );
  }
  const refs = (await db.select({ ref: favorites.ref }).from(favorites).where(eq(favorites.userId, user.id)).orderBy(desc(favorites.createdAt)).limit(100).catch(() => [])).map((r) => r.ref);
  const rows = refs.length ? await db.select().from(agencies).where(inArray(agencies.slug, refs)) : [];
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">Mes favoris</h1>
      {!rows.length ? (
        <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-6 text-center text-sm text-ink-soft">
          Aucun favori pour le moment. Touchez le cœur sur la fiche d&apos;une agence pour la retrouver ici.
          <div className="mt-4 flex justify-center gap-2"><Link href="/agences" className="rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white">Voir les agences</Link></div>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {rows.map((a) => (
            <li key={a.id}>
              <Link href={`/agences/${a.slug}`} className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-white p-4">
                <span className="min-w-0"><span className="block truncate font-extrabold text-ink">{a.name}</span><span className="block text-xs text-ink-soft">Agence{a.city ? ` · ${a.city}` : ""}{a.reviewCount > 0 ? ` · ★ ${a.rating.toFixed(1)}` : ""}</span></span>
                <span className="shrink-0 text-sm font-extrabold text-forest">Voir →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
