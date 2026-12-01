"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ShieldIcon, SnowIcon, SparkIcon, UsersIcon, WifiIcon } from "@/components/Icons";
import { cn, fcfa } from "@/lib/utils";

export type FilterState = {
  from: string;
  to: string;
  zone: string;
  date: string;
  passagers: number;
  tri: "horaire" | "prix" | "securite" | "duree";
  confort: string[];
  securiteMin: number;
  certifiees: boolean;
  maxPrix: number;
};

const AMENITIES = [
  { key: "clim", label: "Clim", Icon: SnowIcon },
  { key: "wifi", label: "Wi-Fi", Icon: WifiIcon },
  { key: "usb", label: "USB", Icon: SparkIcon },
];

export function FiltersBar({ state, resultCount, cheapest }: { state: FilterState; resultCount: number; cheapest: number | null }) {
  const router = useRouter();
  const [local, setLocal] = useState(state);

  useEffect(() => setLocal(state), [state]);

  function push(next: Partial<FilterState>) {
    const merged = { ...local, ...next };
    setLocal(merged);
    const params = new URLSearchParams({
      from: merged.from,
      to: merged.to,
      date: merged.date,
      zone: merged.zone,
      passagers: String(merged.passagers),
      tri: merged.tri,
      securiteMin: String(merged.securiteMin),
      maxPrix: String(merged.maxPrix),
    });
    if (merged.confort.length) params.set("confort", merged.confort.join(","));
    if (merged.certifiees) params.set("certifiees", "1");
    router.push(`/recherche?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="rounded-[26px] border border-ink/12 bg-paper p-4 shadow-[0_20px_50px_-40px_rgba(20,32,26,.7)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/8 pb-3">
        <p className="font-display text-sm font-extrabold">
          {resultCount} départ{resultCount > 1 ? "s" : ""} · {local.from} <span className="text-orange">→</span> {local.to}
        </p>
        <p className="text-xs font-semibold text-ink-soft">
          {cheapest !== null ? `à partir de ${fcfa(cheapest)}` : "aucune offre"} ·{" "}
          <span className="inline-flex items-center gap-1 text-forest">
            <UsersIcon className="h-3.5 w-3.5" /> {local.passagers} passager{local.passagers > 1 ? "s" : ""}
          </span>
        </p>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_1fr_1fr]">
        <div>
          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Trier par</p>
          <div className="flex flex-wrap gap-2">
            {[
              { key: "horaire", label: "Horaire" },
              { key: "prix", label: "Prix" },
              { key: "securite", label: "Sécurité" },
              { key: "duree", label: "Durée" },
            ].map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => push({ tri: option.key as FilterState["tri"] })}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                  local.tri === option.key
                    ? "border-orange bg-orange text-paper"
                    : "border-ink/12 bg-sand/60 text-ink-soft hover:border-orange/50 hover:text-ember",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Confort à bord</p>
          <div className="flex flex-wrap gap-2">
            {AMENITIES.map((amenity) => {
              const active = local.confort.includes(amenity.key);
              return (
                <button
                  key={amenity.key}
                  type="button"
                  onClick={() =>
                    push({
                      confort: active
                        ? local.confort.filter((c) => c !== amenity.key)
                        : [...local.confort, amenity.key],
                    })
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                    active
                      ? "border-forest bg-forest text-paper"
                      : "border-ink/12 bg-sand/60 text-ink-soft hover:border-forest/50 hover:text-forest",
                  )}
                >
                  <amenity.Icon className="h-3.5 w-3.5" />
                  {amenity.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => push({ certifiees: !local.certifiees })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                local.certifiees
                  ? "border-gold bg-gold/25 text-[#8a5c11]"
                  : "border-ink/12 bg-sand/60 text-ink-soft hover:border-gold/60",
              )}
            >
              🏅 Certifiées
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
              <span className="inline-flex items-center gap-1">
                <ShieldIcon className="h-3.5 w-3.5 text-forest" /> Score min
              </span>
              <span className="font-display text-xs font-extrabold text-forest">{local.securiteMin}/100</span>
            </span>
            <input
              type="range"
              min={0}
              max={95}
              step={5}
              value={local.securiteMin}
              onChange={(event) => push({ securiteMin: Number(event.target.value) })}
              className="w-full accent-[#116530]"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
              Prix max
              <span className="font-display text-xs font-extrabold text-ember">{fcfa(local.maxPrix)}</span>
            </span>
            <input
              type="range"
              min={5000}
              max={35000}
              step={500}
              value={local.maxPrix}
              onChange={(event) => push({ maxPrix: Number(event.target.value) })}
              className="w-full accent-[#FF6E00]"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
