/* Coordonnées des villes desservies (pour tracer les trajets sur la carte). */
const CITIES: Record<string, [number, number]> = {
  douala: [4.0511, 9.7679], yaounde: [3.848, 11.5021], bafoussam: [5.4737, 10.4179], kribi: [2.94, 9.91],
  buea: [4.1527, 9.241], bamenda: [5.9631, 10.1591], limbe: [4.0186, 9.2056], dschang: [5.443, 10.053],
  garoua: [9.3014, 13.3977], bertoua: [4.5772, 13.6846], ebolowa: [2.9, 11.15], maroua: [10.591, 14.3157],
};
export const normName = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function cityCoords(name: string): [number, number] | null {
  return CITIES[normName(name)] ?? null;
}
export function directionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
type Pos = { lat: number | null; lng: number | null };
/* Position d'un guichet : ses coordonnées, sinon celles de son quartier. */
export function branchPos(b: Pos & { city: string; zone: string }, hoods: Array<Pos & { city: string; name: string }>): { lat: number; lng: number } | null {
  if (b.lat != null && b.lng != null) return { lat: b.lat, lng: b.lng };
  const h = hoods.find((x) => normName(x.city) === normName(b.city) && normName(x.name) === normName(b.zone) && x.lat != null && x.lng != null);
  return h ? { lat: h.lat as number, lng: h.lng as number } : null;
}
