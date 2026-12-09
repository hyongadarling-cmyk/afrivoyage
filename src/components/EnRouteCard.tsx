import { PARTNERS } from "@/lib/features";
import Link from "next/link";
import { enRouteFor } from "@/lib/enroute";
import { fmtTime } from "@/lib/utils";

export async function EnRouteCard({ userId }: { userId: number }) {
  if (!PARTNERS) return null;
  const r = await enRouteFor(userId);
  if (!r) return null;
  const arriveInMin = Math.max(0, Math.round((r.arriveAt.getTime() - Date.now()) / 60000));
  const eat = r.nextStop?.kind === "nutrition" || r.restaurants.length > 0;
  return (
    <section className="rounded-3xl border border-gold/40 bg-gradient-to-br from-forest to-moss p-4 text-white shadow-lg">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-gold">En route · {r.from} → {r.to}</p>
      {r.nextStop ? (
        <p className="mt-2 text-sm font-semibold">
          {r.nextStop.inMin > 0 ? `Dans environ ${r.nextStop.inMin} min` : "En ce moment"} : {r.nextStop.name} ({r.nextStop.durationMin} min d&apos;arrêt).
        </p>
      ) : null}
      {eat ? (
        <div className="mt-3">
          <p className="font-display text-base font-extrabold">Vous mangez où à l&apos;arrêt ?</p>
          {r.restaurants.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {r.restaurants.map((x) => (
                <Link key={x.slug} href={`/partenaires/${x.slug}`} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold">🍽️ {x.name}{x.stopServed ? ` · ${x.stopServed}` : ""}</Link>
              ))}
            </div>
          ) : <Link href="/restaurants" className="mt-2 inline-block text-xs font-extrabold text-gold underline">Voir les restaurants</Link>}
        </div>
      ) : null}
      <div className="mt-4">
        <p className="font-display text-base font-extrabold">Vous vous reposez dans quel hôtel à {r.to} ?</p>
        <p className="text-xs text-white/70">Arrivée prévue vers {fmtTime(r.arriveAt)} (dans environ {arriveInMin} min, estimation selon l&apos;horaire).</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {r.hotels.map((h) => (
            <Link key={h.slug} href={`/partenaires/${h.slug}`} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold">🏨 {h.name}</Link>
          ))}
          <Link href="/hotels" className="rounded-full bg-gold px-3 py-1.5 text-xs font-extrabold text-ink">Tous les hôtels</Link>
        </div>
      </div>
    </section>
  );
}
