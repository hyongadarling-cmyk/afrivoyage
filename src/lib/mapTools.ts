import type { Control, LayerGroup, Map as LMap } from "leaflet";

type Leaflet = typeof import("leaflet");
export type Hood = { name: string; city?: string; lat: number; lng: number };

/* Outils communs à toutes les cartes : plan/satellite, échelle, plein écran, ma position, quartiers au zoom. */
export function addMapTools(L: Leaflet, map: LMap, container: HTMLElement, hoods: Hood[] = []): () => void {
  /* Fluidité : on charge les tuiles pendant le déplacement (et non à la fin), avec une marge autour de l'écran, et le zoom est plus doux. */
  const smooth = { updateWhenIdle: false, updateInterval: 100, keepBuffer: 5 };
  Object.assign(map.options, { zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90, wheelDebounceTime: 30 });
  const plan = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap", ...smooth });
  /* Satellite « hybride » : photo aérienne + routes + noms de lieux, pour rester lisible */
  const esri = (path: string, extra: object = {}) => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${path}/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, maxNativeZoom: 18, ...smooth, ...extra });
  const sat = L.layerGroup([
    esri("World_Imagery", { attribution: "Imagery © Esri" }),
    esri("Reference/World_Transportation", { opacity: 1, minZoom: 11 }),
    esri("Reference/World_Boundaries_and_Places"),
  ]);
  let stored: string | null = null;
  try { stored = localStorage.getItem("avMapLayer"); } catch { /* stockage indisponible */ }
  (stored === "Satellite" ? sat : plan).addTo(map);
  L.control.layers({ Plan: plan, Satellite: sat }, undefined, { position: "topright" }).addTo(map);
  map.on("baselayerchange", (e: { name: string }) => { try { localStorage.setItem("avMapLayer", e.name); } catch { /* ignoré */ } });
  L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);

  /* Plein écran */
  let saved: Partial<CSSStyleDeclaration> = {};
  let full = false;
  const setFull = (on: boolean, btn?: HTMLElement) => {
    full = on;
    if (on) {
      saved = { position: container.style.position, inset: container.style.inset, width: container.style.width, height: container.style.height, zIndex: container.style.zIndex, borderRadius: container.style.borderRadius };
      Object.assign(container.style, { position: "fixed", inset: "0", width: "100%", height: "100%", zIndex: "9999", borderRadius: "0" });
      document.body.style.overflow = "hidden";
    } else {
      Object.assign(container.style, saved);
      document.body.style.overflow = "";
    }
    if (btn) { btn.innerHTML = on ? "✕" : "⤢"; btn.title = on ? "Fermer le plein écran" : "Agrandir la carte"; }
    setTimeout(() => map.invalidateSize(), 60);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && full) setFull(false, fsBtn); };
  document.addEventListener("keydown", onKey);

  /* Ma position */
  const meLayer: LayerGroup = L.layerGroup().addTo(map);
  const locate = () => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition((p) => {
      meLayer.clearLayers();
      L.circleMarker([p.coords.latitude, p.coords.longitude], { radius: 9, color: "#fff", weight: 3, fillColor: "#1d6ff2", fillOpacity: 1 }).addTo(meLayer).bindTooltip("Vous êtes ici");
      map.setView([p.coords.latitude, p.coords.longitude], 15);
    }, () => undefined, { enableHighAccuracy: true, timeout: 15000 });
  };

  let fsBtn: HTMLElement | undefined;
  const Tools = L.Control.extend({
    onAdd() {
      const box = L.DomUtil.create("div", "leaflet-bar");
      const mk = (html: string, title: string, fn: () => void) => {
        const a = L.DomUtil.create("a", "", box) as HTMLAnchorElement;
        a.href = "#"; a.innerHTML = html; a.title = title;
        a.style.cssText = "font-size:18px;line-height:30px;text-align:center;cursor:pointer;";
        L.DomEvent.on(a, "click", (e) => { L.DomEvent.preventDefault(e); fn(); });
        return a;
      };
      fsBtn = mk("⤢", "Agrandir la carte", () => setFull(!full, fsBtn));
      mk("◎", "Ma position", locate);
      L.DomEvent.disableClickPropagation(box);
      return box;
    },
  }) as unknown as new (o: { position: "topleft" }) => Control;
  new Tools({ position: "topleft" }).addTo(map);

  /* Quartiers : visibles quand on zoome */
  const hoodLayer: LayerGroup = L.layerGroup().addTo(map);
  const drawHoods = () => {
    hoodLayer.clearLayers();
    if (map.getZoom() < 12 || !hoods.length) return;
    const b = map.getBounds();
    let n = 0;
    for (const h of hoods) {
      if (n >= 150) break;
      if (!b.contains([h.lat, h.lng])) continue;
      L.circleMarker([h.lat, h.lng], { radius: 4, color: "#fff", weight: 1, fillColor: "#475569", fillOpacity: 0.9 }).addTo(hoodLayer).bindTooltip(h.name, { permanent: true, direction: "right", className: "hood-label", offset: [4, 0] });
      n++;
    }
  };
  map.on("zoomend moveend", drawHoods);
  drawHoods();

  return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; map.off("zoomend moveend", drawHoods); };
}

/* Repère d'agence : étoile dorée pour l'agence mère, point vert pour une sous-agence, orange si sélectionnée. */
export function agencyPin(L: Leaflet, lat: number, lng: number, o: { main?: boolean; active?: boolean; color?: string }) {
  if (o.main) {
    const size = o.active ? 36 : 30;
    return L.marker([lat, lng], {
      icon: L.divIcon({
        className: "",
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${o.active ? "#f26a1b" : "#f5b400"};border:3px solid #fff;display:grid;place-items:center;font-size:${size - 14}px;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.45)">★</div>`,
      }),
    });
  }
  return L.circleMarker([lat, lng], { radius: o.active ? 11 : 8, color: "#fff", weight: 2, fillColor: o.active ? "#f26a1b" : o.color ?? "#0b6b3a", fillOpacity: 1 });
}

/* ----------------------------- Routes réelles (OSRM, données OpenStreetMap) ----------------------------- */
export type RoadRoute = { coords: Array<[number, number]>; km: number; min: number };

export async function fetchRoadRoute(from: [number, number], to: [number, number]): Promise<RoadRoute | null> {
  const key = `avroute:${from.map((n) => n.toFixed(3)).join(",")}:${to.map((n) => n.toFixed(3)).join(",")}`;
  try { const cached = sessionStorage.getItem(key); if (cached) return JSON.parse(cached) as RoadRoute; } catch { /* pas de cache */ }
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!r.ok) return null;
    const d = (await r.json()) as { routes?: Array<{ distance: number; duration: number; geometry: { coordinates: Array<[number, number]> } }> };
    const rt = d.routes?.[0];
    if (!rt) return null;
    const out: RoadRoute = { coords: rt.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]), km: rt.distance / 1000, min: rt.duration / 60 };
    try { sessionStorage.setItem(key, JSON.stringify(out)); } catch { /* trop gros : tant pis */ }
    return out;
  } catch {
    return null;
  }
}

/* Trait bleu avec liseré blanc : reste lisible sur le plan comme sur le satellite. */
export function drawRoad(L: Leaflet, route: RoadRoute, layer: LayerGroup) {
  layer.clearLayers();
  L.polyline(route.coords, { color: "#ffffff", weight: 9, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(layer);
  L.polyline(route.coords, { color: "#1d6ff2", weight: 5, lineCap: "round", lineJoin: "round" }).addTo(layer);
}

export function fmtRoute(r: RoadRoute) {
  const h = Math.floor(r.min / 60), m = Math.round(r.min % 60);
  return `${Math.round(r.km)} km · ${h ? `${h} h ` : ""}${m} min`;
}
