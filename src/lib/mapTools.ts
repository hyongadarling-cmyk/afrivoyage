import type { Control, LayerGroup, Map as LMap } from "leaflet";

type Leaflet = typeof import("leaflet");
export type Hood = { name: string; city?: string; lat: number; lng: number };

/* Outils communs à toutes les cartes : plan/satellite, échelle, plein écran, ma position, quartiers au zoom. */
export function addMapTools(L: Leaflet, map: LMap, container: HTMLElement, hoods: Hood[] = []): () => void {
  const plan = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" });
  const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imagery © Esri" });
  plan.addTo(map);
  L.control.layers({ Plan: plan, Satellite: sat }, undefined, { position: "topright" }).addTo(map);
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
