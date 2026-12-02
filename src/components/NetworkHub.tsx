"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn, fcfa } from "@/lib/utils";

type Branch = { id: number; name: string; city: string; zone: string; isMain: boolean };
type Msg = { id: number; authorName: string; city: string | null; body: string; createdAt: string; mine: boolean };
type Summary = {
  branches: Array<{ branchId: number | null; upcoming: number; sold: number; revenue: number }>;
  directory: Array<{ id: number; name: string; city: string | null; initials: string; color: string; rating: number }>;
};

const hour = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export function NetworkHub({ branches, agencyName }: { branches: Branch[]; agencyName: string }) {
  const [channel, setChannel] = useState<"reseau" | "agence">("reseau");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [text, setText] = useState("");
  const [city, setCity] = useState(branches[0]?.city ?? "");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (withSummary: boolean) => {
      try {
        const res = await fetch(`/api/network?channel=${channel}${withSummary ? "&summary=1" : ""}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Chargement impossible.");
          return;
        }
        setError(null);
        setMessages(data.messages ?? []);
        if (data.summary) setSummary(data.summary);
      } catch {
        setError("Connexion perdue. Nouvel essai en cours…");
      }
    },
    [channel],
  );

  useEffect(() => {
    load(true);
    const fast = setInterval(() => {
      if (!document.hidden) load(false);
    }, 7000);
    const slow = setInterval(() => {
      if (!document.hidden) load(true);
    }, 45000);
    return () => {
      clearInterval(fast);
      clearInterval(slow);
    };
  }, [load]);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [messages.length, channel]);

  async function send() {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/network", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, text: value, city }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Envoi impossible.");
      else {
        setText("");
        await load(false);
      }
    } finally {
      setSending(false);
    }
  }

  const stats = new Map((summary?.branches ?? []).map((row) => [row.branchId, row]));
  const totalSold = (summary?.branches ?? []).reduce((sum, row) => sum + row.sold, 0);
  const totalRevenue = (summary?.branches ?? []).reduce((sum, row) => sum + row.revenue, 0);
  const cities = new Set(branches.map((b) => b.city)).size;

  return (
    <div className="space-y-6">
      <section className="rounded-[26px] border border-ink/12 bg-paper p-5 sm:p-6">
        <h2 className="font-display text-lg font-extrabold">Tableau de bord du réseau</h2>
        <p className="mt-1 text-sm text-ink-soft">Toutes les villes et tous les guichets de {agencyName}, reliés au même endroit.</p>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["Villes", String(cities)],
            ["Billets vendus", String(totalSold)],
            ["Recettes", fcfa(totalRevenue)],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-sand/70 p-3">
              <dt className="text-[11px] font-bold text-ink-soft">{label}</dt>
              <dd className="mt-1 truncate font-display text-base font-extrabold text-forest sm:text-lg">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {branches.length === 0 && <p className="text-sm text-ink-soft">Ouvrez un guichet dans « Guichets &amp; zones » pour le voir ici.</p>}
          {branches.map((branch) => {
            const row = stats.get(branch.id);
            return (
              <div key={branch.id} className="min-w-0 rounded-2xl border border-ink/10 bg-sand/40 p-4">
                <p className="truncate font-display text-sm font-extrabold text-ink">
                  {branch.city} · {branch.zone}
                </p>
                <p className="truncate text-xs text-ink-soft">{branch.isMain ? "Siège principal" : branch.name}</p>
                <p className="mt-3 text-xs text-ink-soft">
                  <strong className="text-ink">{row?.upcoming ?? 0}</strong> départ(s) à venir ·{" "}
                  <strong className="text-ink">{row?.sold ?? 0}</strong> billet(s)
                </p>
                <p className="mt-1 font-display text-sm font-extrabold text-forest">{fcfa(row?.revenue ?? 0)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-[26px] border border-ink/12 bg-paper p-4 sm:p-6">
        <div className="flex flex-wrap gap-2">
          {[
            ["reseau", "Général · toutes les agences"],
            ["agence", `Équipe de ${agencyName}`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setChannel(key as "reseau" | "agence")}
              className={cn(
                "max-w-full truncate rounded-full border px-4 py-2 text-xs font-extrabold transition",
                channel === key ? "border-ink bg-ink text-paper" : "border-ink/12 bg-paper text-ink-soft",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div ref={box} className="mt-4 h-[52vh] min-h-[300px] space-y-3 overflow-y-auto rounded-2xl bg-sand/60 p-3">
          {messages.length === 0 && !error && <p className="py-10 text-center text-sm text-ink-soft">Aucun message pour l&apos;instant. Lancez la discussion !</p>}
          {error && <p className="rounded-xl bg-danger/10 p-3 text-center text-xs font-bold text-danger">{error}</p>}
          {messages.map((m) => (
            <div key={m.id} className={cn("flex", m.mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-2xl px-3.5 py-2.5", m.mine ? "bg-forest text-white" : "bg-paper text-ink shadow-sm")}>
                <p className={cn("text-[11px] font-extrabold", m.mine ? "text-white/80" : "text-ember")}>
                  {m.authorName}
                  {m.city ? ` · ${m.city}` : ""}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm leading-snug">{m.body}</p>
                <p className={cn("mt-1 text-right text-[10px]", m.mine ? "text-white/60" : "text-ink-soft")}>{hour(m.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr_auto]">
          {branches.length > 0 && (
            <select
              value={city}
              onChange={(event) => setCity(event.target.value)}
              aria-label="Ma ville"
              className="h-11 min-w-0 rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
            >
              {Array.from(new Set(branches.map((b) => b.city))).map((name) => (
                <option key={name} value={name}>
                  Je suis à {name}
                </option>
              ))}
            </select>
          )}
          <input
            value={text}
            maxLength={1000}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && send()}
            placeholder="Écrire un message…"
            className="h-11 min-w-0 rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
          />
          <button
            type="button"
            onClick={send}
            disabled={sending || !text.trim()}
            className="h-11 rounded-xl bg-orange px-5 font-display text-sm font-extrabold text-white disabled:opacity-50"
          >
            Envoyer
          </button>
        </div>
      </section>

      {summary && summary.directory.length > 0 && (
        <section className="rounded-[26px] border border-ink/12 bg-paper p-5 sm:p-6">
          <h3 className="font-display text-base font-extrabold">Agences du réseau</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {summary.directory.map((a) => (
              <div key={a.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-sand/50 p-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-xs font-extrabold text-white" style={{ backgroundColor: a.color }}>
                  {a.initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-ink">{a.name}</p>
                  <p className="truncate text-xs text-ink-soft">
                    {a.city ?? "—"} · ★ {a.rating.toFixed(1)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
