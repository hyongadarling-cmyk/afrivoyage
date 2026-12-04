"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function HomeSearchBar({ cities, defaultFrom }: { cities: string[]; defaultFrom: string }) {
  const router = useRouter();
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const match = cities.find((c) => c.toLowerCase() === to.trim().toLowerCase());
        if (to.trim() && !match) return router.push(`/destinations?q=${encodeURIComponent(to.trim())}`);
        router.push(match ? `/recherche?from=${encodeURIComponent(from)}&to=${encodeURIComponent(match)}` : `/recherche?from=${encodeURIComponent(from)}`);
      }}
    >
      <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-4 shadow-lg shadow-ink/10">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input value={to} onChange={(e) => setTo(e.target.value)} list="home-cities" placeholder="Où souhaitez-vous aller ?" className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-ink outline-none placeholder:text-ink-soft" aria-label="Destination" />
        <datalist id="home-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <label className="relative flex h-12 shrink-0 items-center gap-1 rounded-full bg-white px-3 shadow-lg shadow-ink/10">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-forest" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg>
        <select value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Ville de départ" className="max-w-[6.5rem] appearance-none bg-transparent pr-1 text-sm font-extrabold text-ink outline-none">
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
    </form>
  );
}
