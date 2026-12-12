"use client";

import "leaflet/dist/leaflet.css";
import type { Map as LMap, LayerGroup } from "leaflet";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { directionsUrl, normName } from "@/lib/geo";
import { addMapTools, agencyPin, drawRoad, fetchRoadRoute, fmtRoute, type Hood } from "@/lib/mapTools";
import { FavoriteButton } from "@/components/FavoriteButton";

export type ExplorerAgency = {
  slug: string; name: string; rating: number; reviews: number; rank: number | null; cities: string[]; approx: boolean;
  points: Array<{ lat: number; lng: number; label: string; main?: boolean }>;
  mother: string | null; subs: number;
};
type Me = { lat: number; lng: number };

function dist(a: Me, b: Me) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export function AgencyExplorer({ agencies, initialQuery = "", hoods = [], favs = [] }: { agencies: ExplorerAgency[]; initialQuery?: string; hoods?: Hood[]; favs?: string[] }) {
  const [onlyFav, setOnlyFav] = useState(false);
  const routeLayer = useRef<LayerGroup | null>(null);
  const routeFor = useRef<string | null>(null);
  const [routeMsg, setRouteMsg] = useState("");
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const LRef = useRef<typeof import("leaflet") | null>(null);
  const meLayer = useRef<LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const [q, setQ] = useState(initialQuery);
  const [city, setCity] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [geoMsg, setGeoMsg] = useState("");

  const cityList = useMemo(() => Array.from(new Set(agencies.flatMap((a) => a.cities))).sort((a, b) => a.localeCompare(b, "fr")), [agencies]);
  const nearest = (a: ExplorerAgency) => (me && a.points.length ? Math.min(...a.points.map((p) => dist(me, p))) : null);
  const list = useMemo(() => {
    const nq = normName(q);
    const rows = agencies.filter((a) => (!onlyFav || favs.includes(a.slug)) && (!city || a.cities.includes(city)) && (!nq || normName(a.name).includes(nq) || a.cities.some((c) => normName(c).includes(nq))));
    return rows.sort((a, b) => {
      if (me) return (nearest(a) ?? 9e9) - (nearest(b) ?? 9e9);
      return (a.rank ?? 999) - (b.rank ?? 999);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agencies, q, city, me, onlyFav]);
  const current = list.find((a) => a.slug === selected) ?? null;

  useEffect(() => {
    let cancelled = false;
    let cleanupTools: (() => void) | undefined;
    (async () => {
      const L = (await import("leaflet")).default as unknown as typeof import("leaflet");
      if (cancelled || !el.current) return;
      const map = L.map(el.current, { scrollWheelZoom: true, maxZoom: 19 }).setView([5.5, 12.2], 6);
      cleanupTools = addMapTools(L, map, el.current, hoods);
      routeLayer.current = L.layerGroup().addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      meLayer.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      LRef.current = L;
      setReady(true);
    })();
    return () => { cancelled = true; cleanupTools?.(); mapRef.current?.remove(); mapRef.current = null; setReady(false); };
  }, []);

  useEffect(() => {
    const map = mapRef.current, L = LRef.current, layer = layerRef.current;
    if (!ready || !map || !L || !layer) return;
    if (routeFor.current && routeFor.current !== selected) { routeLayer.current?.clearLayers(); routeFor.current = null; setRouteMsg(""); }
    layer.clearLayers();
    const pts: Array<[number, number]> = [];
    for (const a of list) {
      const active = a.slug === selected;
      for (const p of a.points) {
        const m = agencyPin(L, p.lat, p.lng, { main: p.main, active, color: a.approx ? "#7a8a99" : "#0b6b3a" });
        m.bindTooltip(`${a.name} · ${p.label}`);
        m.on("click", () => setSelected(a.slug));
        m.addTo(layer);
        pts.push([p.lat, p.lng]);
      }
    }
    if (selected && routeFor.current === selected) {
      /* une route est affichée : on ne recentre pas la carte */
    } else if (selected) {
      const a = list.find((x) => x.slug === selected);
      if (a?.points[0]) map.setView([a.points[0].lat, a.points[0].lng], Math.max(map.getZoom(), 14));
    } else if (pts.length > 1) map.fitBounds(pts, { padding: [30, 30], maxZoom: 12 });
    else if (pts.length === 1) map.setView(pts[0], 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, list, selected]);

  useEffect(() => {
    const map = mapRef.current, L = LRef.current, layer = meLayer.current;
    if (!ready || !map || !L || !layer || !me) return;
    layer.clearLayers();
    L.circleMarker([me.lat, me.lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#1d6ff2", fillOpacity: 1 }).addTo(layer).bindTooltip("Vous êtes ici");
  }, [ready, me]);

  async function showRoute() {
    const a = current;
    if (!a?.points[0] || !LRef.current || !routeLayer.current) return;
    setRouteMsg("Calcul de la route…");
    let from = me;
    if (!from) {
      from = await new Promise<Me | null>((resolve) => {
        if (!("geolocation" in navigator)) return resolve(null);
        navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve(null), { enableHighAccuracy: true, timeout: 15000 });
      });
    }
    if (!from) return setRouteMsg("Autorisez la localisation pour tracer la route depuis votre position.");
    const rt = await fetchRoadRoute([from.lat, from.lng], [a.points[0].lat, a.points[0].lng]);
    if (!rt) return setRouteMsg("Route indisponible pour le moment. Utilisez le bouton Itinéraire.");
    routeFor.current = a.slug;
    drawRoad(LRef.current, rt, routeLayer.current);
    if (!me) setMe(from);
    mapRef.current?.fitBounds(rt.coords, { padding: [40, 40] });
    setRouteMsg(`🛣️ ${fmtRoute(rt)} jusqu'à l'agence (estimation)`);
  }

  function locate() {
    if (!("geolocation" in navigator)) return setGeoMsg("La localisation n'est pas disponible sur cet appareil.");
    setGeoMsg("Localisation…");
    navigator.geolocation.getCurrentPosition(
      (p) => { setMe({ lat: p.coords.latitude, lng: p.coords.longitude }); setSelected(null); setGeoMsg(""); mapRef.current?.setView([p.coords.latitude, p.coords.longitude], 11); },
      () => setGeoMsg("Autorisez la localisation dans le navigateur pour trier par distance."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4">
      <div className="flex gap-2">
        <input value={q} onChange={(e) => { setQ(e.target.value); setSelected(null); }} placeholder="🔎 Nom d'agence ou ville…" className="h-12 min-w-0 flex-1 rounded-full border border-ink/15 bg-white px-5 text-sm font-semibold shadow-sm" />
        <button type="button" onClick={locate} className="h-12 shrink-0 rounded-full bg-forest px-4 text-xs font-extrabold text-white">📍 Près de moi</button>
      </div>
      {geoMsg && <p className="mt-2 text-xs font-bold text-ink-soft">{geoMsg}</p>}
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {favs.length > 0 && <button type="button" onClick={() => { setOnlyFav((v) => !v); setSelected(null); }} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${onlyFav ? "border-gold bg-gold text-ink" : "border-ink/15 bg-white text-ink"}`}>♥ Mes favoris</button>}
        {["", ...cityList].map((c) => (
          <button key={c || "all"} type="button" onClick={() => { setCity(c); setSelected(null); }} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${city === c ? "border-forest bg-forest text-white" : "border-ink/15 bg-white text-ink"}`}>{c || "Toutes les villes"}</button>
        ))}
      </div>
      <div ref={el} className="z-0 mt-3 h-[48vh] min-h-[280px] w-full overflow-hidden rounded-3xl border border-ink/10 bg-sand/40" />
      {current && (
        <div className="mt-3 rounded-2xl border border-orange/40 bg-white p-4 shadow-md">
          <div className="flex items-start justify-between gap-3">
            <p className="font-display text-lg font-extrabold text-ink">{current.name}</p>
            <FavoriteButton kind="agency" refId={current.slug} initial={favs.includes(current.slug)} variant="light" />
          </div>
          <p className="text-xs font-semibold text-ink-soft">★ {current.rating.toFixed(1)}{current.reviews ? ` (${current.reviews} avis)` : ""} · {current.cities.join(", ") || "Ville non renseignée"}{nearest(current) != null ? ` · ${Math.round(nearest(current) as number)} km` : ""}</p>
          {current.mother && <p className="mt-1 text-xs font-bold text-ink">★ Agence mère : {current.mother}{current.subs > 0 ? ` · ${current.subs} sous-agence${current.subs > 1 ? "s" : ""}` : ""}</p>}
          {routeMsg && <p className="mt-2 text-xs font-bold text-forest">{routeMsg}</p>}
          {current.approx && <p className="mt-1 text-[11px] text-ink-soft">Position approximative (centre-ville).</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/agences/${current.slug}`} className="rounded-full bg-orange px-4 py-2 text-xs font-extrabold text-white">Voir la fiche</Link>
            {current.points[0] && <button type="button" onClick={showRoute} className="rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white">🛣️ Voir la route</button>}
            {current.points[0] && <a href={directionsUrl(current.points[0].lat, current.points[0].lng)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-forest px-4 py-2 text-xs font-extrabold text-forest">Itinéraire</a>}
            <Link href={`/recherche`} className="rounded-full border border-ink/20 px-4 py-2 text-xs font-extrabold text-ink">Chercher un trajet</Link>
          </div>
        </div>
      )}
      <h2 className="mt-5 font-display text-lg font-extrabold text-ink">{list.length} agence{list.length > 1 ? "s" : ""}{me ? " · les plus proches d'abord" : ""}</h2>
      {!list.length ? <p className="mt-2 rounded-2xl bg-sand/60 p-4 text-sm text-ink-soft">Aucune agence ne correspond. Essayez une autre ville ou un autre nom.</p> : (
        <ul className="mt-3 space-y-2">
          {list.map((a) => (
            <li key={a.slug}>
              <button type="button" onClick={() => { setSelected(a.slug); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left ${a.slug === selected ? "border-orange bg-orange/10" : "border-ink/10 bg-white"}`}>
                <span className="min-w-0"><span className="block truncate text-sm font-extrabold text-ink">{a.name}</span><span className="block truncate text-xs text-ink-soft">{a.cities.join(" · ") || "Ville non renseignée"}{a.subs > 0 ? ` · ${a.subs} sous-agence${a.subs > 1 ? "s" : ""}` : ""}</span></span>
                <span className="shrink-0 text-right text-xs font-extrabold text-ink">★ {a.rating.toFixed(1)}{nearest(a) != null && <span className="block text-forest">{Math.round(nearest(a) as number)} km</span>}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
