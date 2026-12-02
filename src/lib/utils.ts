export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function fcfa(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`;
}

export function shortFcfa(amount: number): string {
  if (amount >= 1000) return `${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k`;
  return `${amount}`;
}

const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const DAYS_SHORT = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/* Le Cameroun est en UTC+1 toute l'année (pas d'heure d'été) : on affiche toujours l'heure locale
   du pays, que la page soit rendue par le serveur (UTC) ou par le téléphone. */
export const WAT_OFFSET_MS = 3600000;
function wat(date: Date | string): Date {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Date(d.getTime() + WAT_OFFSET_MS);
}

export function fmtTime(date: Date | string): string {
  const d = wat(date);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export function fmtDayShort(date: Date | string): string {
  const d = wat(date);
  return `${DAYS_SHORT[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 4)}.`;
}

export function fmtDayLong(date: Date | string): string {
  const d = wat(date);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function toInputDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

export function relativeDay(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const same = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, today)) return "Aujourd'hui";
  if (same(d, tomorrow)) return "Demain";
  return DAYS[d.getDay()];
}

export function durationLabel(from: Date | string, to: Date | string): string {
  const a = typeof from === "string" ? new Date(from) : from;
  const b = typeof to === "string" ? new Date(to) : to;
  const mins = Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h}h${String(m).padStart(2, "0")}`;
}

export function durationMinutes(from: Date | string, to: Date | string): number {
  const a = typeof from === "string" ? new Date(from) : from;
  const b = typeof to === "string" ? new Date(to) : to;
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));
}

export const AMENITY_LABELS: Record<string, string> = {
  clim: "Climatisation",
  wifi: "Wi-Fi à bord",
  usb: "Prises USB",
  tv: "Écrans TV",
  inclinaison: "Sièges inclinables",
  calePied: "Repose-pieds",
  soutes: "Soutes à bagages",
  eau: "Eau offerte",
};

export const ZONE_LABELS: Record<string, string> = {
  avant: "Zone avant",
  milieu: "Zone milieu",
  arriere: "Zone arrière",
};

export const ZONE_HINTS: Record<string, string> = {
  avant: "Embarquement prioritaire, descente rapide",
  milieu: "Le plus stable, idéal pour dormir",
  arriere: "Tarif le plus doux, ambiance animée",
};

export function seatSideLabel(side: string): string {
  return side === "fenetre" ? "Fenêtre" : side === "couloir" ? "Couloir" : side;
}

export function refCode(prefix: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 8; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${out}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function scoreColor(score: number): string {
  if (score >= 85) return "#1FA971";
  if (score >= 70) return "#F2A93B";
  return "#E0533D";
}

export function scoreVerdict(score: number): string {
  if (score >= 90) return "Excellente fiabilité";
  if (score >= 80) return "Trajet sûr";
  if (score >= 70) return "Vigilance modérée";
  return "Risque élevé";
}
