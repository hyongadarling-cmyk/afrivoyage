import { PARTNERS } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { inbox } from "@/lib/chat";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Messages — AfriVoyage", robots: { index: false } };

const ROLE: Record<string, string> = { hotel: "Hôtel", restaurant: "Restaurant", agence: "Agence", client: "Voyageur" };
const when = (d: Date) => new Date(new Date(d).getTime() + 3600000).toISOString().slice(0, 16).replace("T", " ");

export default async function MessagesPage() {
  const user = await currentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Messages</h1>
        <p className="mt-3 text-sm text-ink-soft">Connectez-vous pour discuter avec les hôtels, restaurants et agences.</p>
        <Link href="/connexion?next=/messages" className="mt-6 inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-ink">Se connecter</Link>
      </div>
    );
  }
  const rows = await inbox(user.id);
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">Messages</h1>
      <ul className="mt-4 space-y-2">
        {rows.map((c) => (
          <li key={c.id}>
            <Link href={`/messages/${c.id}`} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-white p-3 shadow-sm">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-forest font-display text-sm font-extrabold text-white">{c.title.slice(0, 2).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2"><span className="truncate font-extrabold text-ink">{c.title}</span><span className="shrink-0 text-[10px] text-ink-soft">{when(c.last_message_at)}</span></span>
                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-forest">{ROLE[c.role] ?? c.role}</span>
                <span className={`block truncate text-sm ${c.unread ? "font-bold text-ink" : "text-ink-soft"}`}>{c.last_preview || "Nouvelle discussion"}</span>
              </span>
              {c.unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-danger px-1.5 text-xs font-extrabold text-white">{c.unread}</span>}
            </Link>
          </li>
        ))}
        {!rows.length && (
          <li className="rounded-2xl border border-ink/10 bg-white p-6 text-center text-sm text-ink-soft">
            Aucune discussion. Ouvrez la fiche d&apos;un hôtel, d&apos;un restaurant ou d&apos;une agence et touchez « Contacter ».
            <div className="mt-4 flex justify-center gap-2">{PARTNERS && <><Link href="/hotels" className="rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white">Hôtels</Link><Link href="/restaurants" className="rounded-full border border-ink/15 px-4 py-2 text-xs font-extrabold">Restaurants</Link></>}<Link href="/agences" className="rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white">Agences</Link></div>
          </li>
        )}
      </ul>
    </div>
  );
}
