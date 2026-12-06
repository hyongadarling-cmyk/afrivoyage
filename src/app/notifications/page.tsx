import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { PushToggle } from "@/components/PushToggle";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Alertes — AfriVoyage", robots: { index: false } };

export default async function NotificationsPage() {
  const user = await currentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Alertes</h1>
        <p className="mt-3 text-sm text-ink-soft">Connectez-vous pour voir vos confirmations, rappels de départ et réponses des établissements.</p>
        <Link href="/connexion?next=/notifications" className="mt-6 inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-white">Se connecter</Link>
      </div>
    );
  }
  const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(60);
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">Alertes</h1>
      <PushToggle />
      <ul className="mt-4 space-y-2">
        {rows.map((n) => (
          <li key={n.id} className="rounded-2xl border border-ink/10 bg-white p-4">
            <p className="text-sm font-extrabold text-ink">{n.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">{n.body}</p>
            <p className="mt-2 text-[11px] text-ink-soft/70">{new Date(n.createdAt.getTime() + 3600000).toISOString().slice(0, 16).replace("T", " ")}</p>
          </li>
        ))}
        {!rows.length && <li className="rounded-2xl border border-ink/10 bg-white p-6 text-center text-sm text-ink-soft">Aucune alerte pour le moment.</li>}
      </ul>
    </div>
  );
}
