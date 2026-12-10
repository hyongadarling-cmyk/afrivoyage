import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agencies, parcels } from "@/db/schema";
import { MapView } from "@/components/MapView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Suivre un colis — AfriVoyage" };
const STEPS: Array<[string, string]> = [["depose", "Déposé à l'agence"], ["en_route", "En route"], ["arrive", "Arrivé, prêt à retirer"], ["retire", "Retiré par le destinataire"]];

export default async function TrackParcelPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const code = ((await searchParams).code ?? "").trim().toUpperCase().slice(0, 20);
  let found: { tripId: number | null; status: string; description: string; receiverName: string; agency: string; updatedAt: Date } | null = null;
  let error = false;
  if (code) {
    try {
      const [row] = await db.select({ tripId: parcels.tripId, status: parcels.status, description: parcels.description, receiverName: parcels.receiverName, updatedAt: parcels.updatedAt, agency: agencies.name }).from(parcels).innerJoin(agencies, eq(agencies.id, parcels.agencyId)).where(eq(parcels.code, code)).limit(1);
      found = row ?? null;
    } catch { error = true; }
  }
  const current = found ? STEPS.findIndex(([k]) => k === found!.status) : -1;
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-8">
      <h1 className="font-display text-2xl font-extrabold text-ink">Suivre un colis</h1>
      <form className="flex gap-2">
        <input name="code" defaultValue={code} placeholder="Code, ex. COL-AB12CD34" className="h-11 min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-3 text-sm uppercase" />
        <button className="h-11 rounded-full bg-forest px-5 text-sm font-extrabold text-white">Suivre</button>
      </form>
      {error && <p className="rounded-xl bg-orange/15 p-3 text-sm font-bold">Le suivi est momentanément indisponible.</p>}
      {code && !found && !error && <p className="rounded-xl bg-sand/60 p-3 text-sm font-bold text-ink">Aucun colis avec ce code. Vérifiez-le auprès de l&apos;agence.</p>}
      {found && (
        <section className="rounded-2xl border border-ink/10 bg-white p-5">
          <p className="font-extrabold text-ink">{found.description}</p>
          <p className="text-xs text-ink-soft">Pour {found.receiverName} · {found.agency}</p>
          <ol className="mt-4 space-y-3">
            {STEPS.map(([k, label], i) => (
              <li key={k} className={`flex items-center gap-3 text-sm ${i <= current ? "font-extrabold text-forest" : "text-ink/40"}`}>
                <span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${i <= current ? "bg-forest text-white" : "bg-ink/10"}`}>{i <= current ? "✓" : i + 1}</span>{label}
              </li>
            ))}
          </ol>
          {found.status === "en_route" && found.tripId && <div className="mt-4"><MapView markers={[]} liveTripId={found.tripId} height={220} /></div>}
          <p className="mt-4 text-[11px] text-ink-soft">Dernière mise à jour : {found.updatedAt.toLocaleString("fr-FR")}</p>
        </section>
      )}
    </main>
  );
}
