import type { PartnerStats } from "@/lib/partnerStats";

const f = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

export function PartnerDashboard({ s, rating, reviewCount, kind }: { s: PartnerStats; rating: number; reviewCount: number; kind: string }) {
  const max = Math.max(1, ...s.week.map((w) => w.n));
  const tiles: Array<[string, string, string?]> = [
    ["À traiter", String(s.pending), s.pending ? "bg-orange/15" : ""],
    [kind === "hotel" ? "Réservations acceptées" : "Commandes acceptées", String(s.confirmed)],
    ["Revenu net 30 jours", f(s.net30)],
    ["Revenu net total", f(s.netAll)],
    ["Clients", `${s.clients}${s.repeatClients ? ` (${s.repeatClients} fidèles)` : ""}`],
    ["Note", reviewCount ? `${rating.toFixed(1)} / 5 · ${reviewCount} avis` : "Pas encore d'avis"],
  ];
  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-extrabold text-ink">Tableau de bord</h2>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {tiles.map(([label, value, tone]) => (
          <div key={label} className={`rounded-2xl border border-ink/10 bg-white p-3 ${tone ?? ""}`}>
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">{label}</p>
            <p className="mt-1 font-display text-base font-extrabold text-ink">{value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-ink/10 bg-white p-4">
        <p className="text-xs font-extrabold text-ink">Acceptées ces 7 derniers jours</p>
        <div className="mt-3 flex h-20 items-end gap-2">
          {s.week.map((w) => (
            <div key={w.day} className="flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-t-md bg-forest/80" style={{ height: `${Math.max(4, (w.n / max) * 64)}px` }} title={`${w.n}`} />
              <span className="text-[10px] font-bold text-ink-soft">{w.day}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-ink-soft">Revenu brut 30 jours : {f(s.gross30)} · refusées {s.refused} · annulées {s.cancelled}</p>
      </div>
      {s.topLabels.length ? (
        <div className="rounded-2xl border border-ink/10 bg-white p-4 text-sm">
          <p className="text-xs font-extrabold text-ink">Les plus demandés</p>
          <ul className="mt-2 space-y-1">{s.topLabels.map((t) => <li key={t.label} className="flex justify-between gap-2"><span className="truncate">{t.label}</span><b>{t.n}</b></li>)}</ul>
        </div>
      ) : null}
      {kind === "hotel" ? (
        <div className="rounded-2xl border border-ink/10 bg-white p-4 text-sm">
          <p className="text-xs font-extrabold text-ink">Prochaines arrivées</p>
          {s.upcoming.length ? (
            <ul className="mt-2 space-y-2">
              {s.upcoming.map((u) => (
                <li key={u.ref} className="flex justify-between gap-2 text-xs"><span><b>{u.checkIn}</b> · {u.guest || "Client"} · {u.label}</span>{u.phone ? <a href={`tel:${u.phone.replace(/\s/g, "")}`} className="shrink-0 font-bold text-forest underline">Appeler</a> : null}</li>
              ))}
            </ul>
          ) : <p className="mt-1 text-xs text-ink-soft">Aucune arrivée prévue.</p>}
        </div>
      ) : null}
    </section>
  );
}
