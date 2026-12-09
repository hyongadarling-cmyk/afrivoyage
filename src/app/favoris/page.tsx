import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { favorites, partners } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { fcfa } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mes favoris — AfriVoyage", robots: { index: false } };

export default async function FavoritesPage() {
  const user = await currentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Mes favoris</h1>
        <p className="mt-3 text-sm text-ink-soft">Connectez-vous pour retrouver vos hôtels et restaurants préférés.</p>
        <Link href="/connexion?next=/favoris" className="mt-6 inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-white">Se connecter</Link>
      </div>
    );
  }
  const refs = (await db.select({ ref: favorites.ref }).from(favorites).where(eq(favorites.userId, user.id)).orderBy(desc(favorites.createdAt)).limit(100)).map((r) => r.ref);
  const rows = refs.length ? (await db.select().from(partners).where(inArray(partners.slug, refs))).filter((p) => p.status === "actif") : [];
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">Mes favoris</h1>
      {!rows.length ? (
        <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-6 text-center text-sm text-ink-soft">
          Aucun favori pour le moment. Touchez le cœur sur la fiche d&apos;un hôtel ou d&apos;un restaurant pour le retrouver ici.
          <div className="mt-4 flex justify-center gap-2">{PARTNERS ? <><Link href="/hotels" className="rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white">Voir les hôtels</Link><Link href="/restaurants" className="rounded-full border border-ink/15 px-4 py-2 text-xs font-extrabold">Voir les restaurants</Link></> : <Link href="/agences" className="rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white">Voir les agences</Link>}</div>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {rows.map((p) => (
            <li key={p.id}>
              <Link href={`/partenaires/${p.slug}`} className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-white p-4">
                <span className="min-w-0"><span className="block truncate font-extrabold text-ink">{p.name}</span><span className="block text-xs text-ink-soft">{p.kind === "hotel" ? "Hôtel" : "Restaurant"} · {p.city} · ★ {p.rating.toFixed(1)}</span></span>
                <span className="shrink-0 text-sm font-extrabold text-forest">dès {fcfa(p.priceFromFcfa)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
