"use client";

import "leaflet/dist/leaflet.css";
import type { Map as LMap, CircleMarker } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { addMapTools, agencyPin, drawRoad, fetchRoadRoute, fmtRoute, type Hood } from "@/lib/mapTools";

export type MapMarker = { lat: number; lng: number; label: string; color?: string; main?: boolean };
type Live = { lat: number; lng: number; updatedAt: string };

export function MapView({ markers, line, liveTripId, height = 260, hoods, road }: { markers: MapMarker[]; line?: Array<[number, number]>; liveTripId?: number; height?: number; hoods?: Hood[]; road?: boolean }) {
  const [routeInfo, setRouteInfo] = useState("");
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LMap | null>(null);
  const LRef = useRef<typeof import("leaflet") | null>(null);
  const liveRef = useRef<CircleMarker | null>(null);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState<Live | null>(null);
  const [loaded, setLoaded] = useState(!liveTripId);
  const key = JSON.stringify({ markers, line, h: hoods?.length ?? 0 });

  useEffect(() => {
    let cancelled = false;
    let cleanupTools: (() => void) | undefined;
    (async () => {
      const L = (await import("leaflet")).default as unknown as typeof import("leaflet");
      if (cancelled || !el.current) return;
      const map = L.map(el.current, { scrollWheelZoom: false, attributionControl: true, maxZoom: 19 });
      cleanupTools = addMapTools(L, map, el.current, hoods);
      const pts: Array<[number, number]> = [];
      for (const m of markers) {
        agencyPin(L, m.lat, m.lng, { main: m.main, color: m.color }).addTo(map).bindTooltip(m.label);
        pts.push([m.lat, m.lng]);
      }
      const straight = line && line.length > 1 ? L.polyline(line, { color: "#0b4dbb", weight: 3, dashArray: "6 6" }).addTo(map) : null;
      const all = [...pts, ...(line ?? [])];
      if (all.length > 1) map.fitBounds(all, { padding: [30, 30] });
      else if (all.length === 1) map.setView(all[0], 15);
      else map.setView([5.5, 12.2], 6);
      mapRef.current = map;
      LRef.current = L;
      setReady(true);
      if (road && line && line.length === 2) {
        fetchRoadRoute(line[0], line[1]).then((rt) => {
          if (cancelled || !rt || mapRef.current !== map) return;
          straight?.remove();
          const g = L.layerGroup().addTo(map);
          drawRoad(L, rt, g);
          map.fitBounds(rt.coords, { padding: [30, 30] });
          setRouteInfo(fmtRoute(rt));
        });
      }
    })();
    return () => {
      cancelled = true;
      cleanupTools?.();
      mapRef.current?.remove();
      mapRef.current = null;
      liveRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!liveTripId) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await fetch(`/api/trips/${liveTripId}/position`, { cache: "no-store" });
        const d = (await r.json()) as { live?: boolean } & Partial<Live>;
        if (!stop) setLive(d.live && d.lat != null && d.lng != null && d.updatedAt ? { lat: d.lat, lng: d.lng, updatedAt: d.updatedAt } : null);
      } catch { /* hors ligne : on garde la dernière position */ }
      if (!stop) setLoaded(true);
    };
    tick();
    const id = setInterval(tick, 12000);
    return () => { stop = true; clearInterval(id); };
  }, [liveTripId]);

  useEffect(() => {
    const map = mapRef.current, L = LRef.current;
    if (!ready || !map || !L) return;
    if (!live) { liveRef.current?.remove(); liveRef.current = null; return; }
    if (!liveRef.current) {
      liveRef.current = L.circleMarker([live.lat, live.lng], { radius: 11, color: "#fff", weight: 3, fillColor: "#f26a1b", fillOpacity: 1 }).addTo(map).bindTooltip("Le bus", { permanent: true, direction: "top" });
      map.setView([live.lat, live.lng], Math.max(map.getZoom(), 9));
    } else liveRef.current.setLatLng([live.lat, live.lng]);
  }, [live, ready]);

  const mins = live ? Math.max(0, Math.round((Date.now() - new Date(live.updatedAt).getTime()) / 60000)) : 0;
  return (
    <div>
      <div ref={el} style={{ height }} className="z-0 w-full overflow-hidden rounded-2xl border border-ink/10 bg-sand/40" />
      {routeInfo && <p className="mt-2 text-xs font-bold text-ink-soft">🛣️ Route : {routeInfo} (estimation)</p>}
      {liveTripId && loaded && (
        <p className={`mt-2 text-xs font-bold ${live ? "text-forest" : "text-ink-soft"}`}>
          {live ? `🟠 Bus localisé en direct (mis à jour il y a ${mins < 1 ? "moins d'1" : mins} min)` : "Position du bus non partagée pour l'instant."}
        </p>
      )}
    </div>
  );
}
