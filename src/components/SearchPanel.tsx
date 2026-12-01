"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusIcon, SearchIcon, SwapIcon, UsersIcon } from "@/components/Icons";
import { cn, toInputDate } from "@/lib/utils";

export function SearchPanel({
  cities,
  initial,
  variant = "hero",
  popular,
  zones = [],
}: {
  cities: Array<{ name: string; region: string | null }>;
  initial?: { from?: string; to?: string; zone?: string; date?: string; passengers?: number };
  variant?: "hero" | "bar";
  popular?: string[];
  zones?: string[];
}) {
  const router = useRouter();
  const [from, setFrom] = useState(initial?.from ?? "Douala");
  const [to, setTo] = useState(initial?.to ?? "Yaoundé");
  const [zone, setZone] = useState(initial?.zone ?? "");
  const [date, setDate] = useState(initial?.date ?? toInputDate(new Date(Date.now() + 86400000)));
  const [passengers, setPassengers] = useState(initial?.passengers ?? 1);
  const [swapping, setSwapping] = useState(false);

  function swap() {
    setSwapping(true);
    setFrom(to);
    setTo(from);
    window.setTimeout(() => setSwapping(false), 420);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams({ from, to, date, passagers: String(passengers) });
    if (zone.trim()) params.set("zone", zone.trim());
    router.push(`/recherche?${params.toString()}`);
  }

  return (
    <form
      onSubmit={submit}
      className={cn(
        "relative w-full rounded-[28px] border bg-paper/95 p-4 shadow-[0_40px_80px_-48px_rgba(20,32,26,.75)] backdrop-blur sm:p-5",
        variant === "hero" ? "border-ink/12" : "border-ink/10",
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-forest/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-forest">
          <BusIcon className="h-4 w-4" /> Bus interurbain
        </span>
        <span className="text-[11px] font-semibold text-ink-soft">
          Paiement Mobile Money · reçu SMS sans internet
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr_1fr_0.9fr_auto_auto]">
        <Field label="Départ" value={from} onChange={setFrom} cities={cities} listId="cities-from" />
        <button
          type="button"
          onClick={swap}
          aria-label="Inverser départ et destination"
          className="mx-auto hidden h-11 w-11 place-items-center self-end rounded-full border border-ink/12 bg-sand text-ink transition hover:border-orange hover:text-orange lg:grid"
        >
          <SwapIcon className={cn("h-5 w-5 transition-transform duration-500", swapping && "rotate-180")} />
        </button>
        <Field label="Destination" value={to} onChange={setTo} cities={cities} listId="cities-to" />

        <label className="block">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
            Zone / quartier <span className="normal-case text-ink-soft/60">(optionnel)</span>
          </span>
          <input
            list="zones-depart"
            value={zone}
            onChange={(event) => setZone(event.target.value)}
            placeholder="Bonanjo, Mvan, Nkwen…"
            className="h-11 w-full rounded-xl border border-ink/12 bg-sand/60 px-3 text-sm font-semibold text-ink outline-none transition focus:border-orange focus:bg-paper"
          />
          <datalist id="zones-depart">
            {zones.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">Date</span>
          <input
            type="date"
            value={date}
            min={toInputDate(new Date())}
            onChange={(event) => setDate(event.target.value)}
            className="h-11 w-full rounded-xl border border-ink/12 bg-sand/60 px-3 text-sm font-semibold text-ink outline-none transition focus:border-orange focus:bg-paper"
          />
        </label>

        <div>
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">Passagers</span>
          <div className="flex h-11 items-center gap-1 rounded-xl border border-ink/12 bg-sand/60 px-2">
            <Stepper direction={-1} onClick={() => setPassengers((p) => Math.max(1, p - 1))} />
            <span className="flex min-w-[54px] items-center justify-center gap-1 text-sm font-bold">
              <UsersIcon className="h-4 w-4 text-forest" />
              {passengers}
            </span>
            <Stepper direction={1} onClick={() => setPassengers((p) => Math.min(12, p + 1))} />
          </div>
        </div>

        <button
          type="submit"
          className="group flex h-11 items-center justify-center gap-2 self-end rounded-xl bg-orange px-6 font-display text-sm font-extrabold text-paper shadow-[0_16px_30px_-16px_rgba(255,110,0,.95)] transition hover:bg-ember active:scale-[.98] lg:w-auto"
        >
          <SearchIcon className="h-4 w-4 transition-transform group-hover:scale-110" />
          Rechercher
        </button>
      </div>

      {popular && popular.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink/8 pt-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">🔥 Populaires</span>
          {popular.map((route) => (
            <button
              key={route}
              type="button"
              onClick={() => {
                const [a, b] = route.split(" → ");
                setFrom(a);
                setTo(b);
              }}
              className="rounded-full border border-ink/10 bg-sand px-3 py-1 text-[11px] font-semibold text-ink-soft transition hover:border-orange/50 hover:text-ember"
            >
              {route}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  cities,
  listId,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  cities: Array<{ name: string; region: string | null }>;
  listId: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">{label}</span>
      <input
        list={listId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Ville de départ"
        className="h-11 w-full rounded-xl border border-ink/12 bg-sand/60 px-3 text-sm font-semibold text-ink outline-none transition focus:border-orange focus:bg-paper"
      />
      <datalist id={listId}>
        {cities.map((city) => (
          <option key={city.name} value={city.name}>
            {city.region ?? ""}
          </option>
        ))}
      </datalist>
    </label>
  );
}

function Stepper({ direction, onClick }: { direction: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={direction > 0 ? "Ajouter un passager" : "Retirer un passager"}
      className="grid h-7 w-7 place-items-center rounded-lg border border-ink/12 bg-paper text-sm font-bold text-ink transition hover:border-orange hover:text-orange"
    >
      {direction > 0 ? "+" : "−"}
    </button>
  );
}
