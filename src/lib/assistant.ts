import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { agencies, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { listCities, searchTrips, type TripResult } from "@/lib/data";
import { durationLabel, fcfa, fmtTime, relativeDay } from "@/lib/utils";

export type AssistantReply = {
  intent: string;
  text: string;
  trips?: Array<Pick<TripResult, "id" | "departAt" | "arriveAt" | "priceFcfa" | "safetyScore" | "seatsFree" | "origin" | "destination"> & {
    agencyName: string;
    agencyInitials: string;
    agencyColor: string;
    certified: boolean;
    rating: number;
    vehicleLabel: string;
    amenities: string[];
    zones: Record<string, { free: number; total: number; closed: boolean }>;
  }>;
  suggestions: string[];
  memory?: string[];
};

const norm = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9à-ÿ' ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const DAY_WORDS: Record<string, number> = {
  dimanche: 0,
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
};

function parseDate(text: string): { date?: string; label?: string } {
  const today = new Date();
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  if (/aujourd.?hui|ce soir|tout de suite|maintenant/.test(text)) return { date: iso(today), label: "aujourd'hui" };
  if (/demain/.test(text) && !/apres-demain/.test(text)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    return { date: iso(d), label: "demain" };
  }
  if (/apres-demain/.test(text)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 2);
    return { date: iso(d), label: "après-demain" };
  }
  const inDays = text.match(/dans (\d+) jours?/);
  if (inDays) {
    const d = new Date(today);
    d.setDate(d.getDate() + Number(inDays[1]));
    return { date: iso(d), label: `dans ${inDays[1]} jours` };
  }
  const slash = text.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (slash) {
    const year = slash[3] ? (slash[3].length === 2 ? 2000 + Number(slash[3]) : Number(slash[3])) : today.getFullYear();
    const d = new Date(year, Number(slash[2]) - 1, Number(slash[1]));
    if (!Number.isNaN(d.getTime())) return { date: iso(d), label: `le ${Number(slash[1])}/${Number(slash[2])}` };
  }
  for (const [word, index] of Object.entries(DAY_WORDS)) {
    if (text.includes(word)) {
      const d = new Date(today);
      const delta = (index - d.getDay() + 7) % 7 || 7;
      d.setDate(d.getDate() + delta);
      return { date: iso(d), label: word };
    }
  }
  if (/week-?end|samedi ou dimanche/.test(text)) {
    const d = new Date(today);
    const delta = (6 - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + delta);
    return { date: iso(d), label: "ce week-end" };
  }
  return {};
}

function parseArrivalConstraint(text: string): { hour?: number; minute?: number; kind?: "before" | "after" | "at"; label?: string } {
  const before = text.match(/avant (\d{1,2})\s?[h:](\d{1,2})?/);
  if (before) return { hour: Number(before[1]), minute: before[2] ? Number(before[2]) : 0, kind: "before", label: `${before[1]}h${before[2] ?? "00"}` };
  const after = text.match(/apres (\d{1,2})\s?[h:](\d{1,2})?/);
  if (after) return { hour: Number(after[1]), minute: after[2] ? Number(after[2]) : 0, kind: "after", label: `${after[1]}h${after[2] ?? "00"}` };
  const at = text.match(/\b(?:a|vers) (\d{1,2})\s?[h:](\d{1,2})?\b/);
  if (at) return { hour: Number(at[1]), minute: at[2] ? Number(at[2]) : 0, kind: "at", label: `${at[1]}h${at[2] ?? "00"}` };
  return {};
}

function parsePassengers(text: string): number | undefined {
  const words: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 };
  const digits = text.match(/(\d+)\s*(?:passagers?|personnes?|places?|billets?|voyageurs?)/);
  if (digits) return Number(digits[1]);
  for (const [word, value] of Object.entries(words)) {
    if (new RegExp(`\\b${word}\\b\\s*(passagers?|personnes?|places?|billets?)`).test(text)) return value;
  }
  if (/en famille|groupe|scolaire|nous sommes|on est/.test(text)) return 4;
  return undefined;
}

async function cityNames(): Promise<string[]> {
  const all = await listCities();
  return all.map((c) => c.name);
}

const ORIGIN_HINT = /(de|depuis|du|au depart de|partir de|je pars de|quittant|sortant de|en partance de)\s+$/;
const DEST_HINT = /(a|vers|pour|destination|etre a|aller a|arriver a|rejoindre|jusqu a|dois etre a|etre rendu a)\s+$/;

export function extractRoute(text: string, names: string[]): { origin?: string; destination?: string } {
  const flat = ` ${norm(text)} `;
  const occurrences: Array<{ city: string; index: number; before: string }> = [];
  for (const name of names) {
    const needle = norm(name);
    if (!needle) continue;
    let index = flat.indexOf(needle);
    while (index !== -1) {
      occurrences.push({ city: name, index, before: flat.slice(Math.max(0, index - 26), index) });
      index = flat.indexOf(needle, index + needle.length);
    }
  }
  occurrences.sort((a, b) => a.index - b.index);

  let origin: string | undefined;
  let destination: string | undefined;
  for (const occurrence of occurrences) {
    if (origin && destination) break;
    if (ORIGIN_HINT.test(occurrence.before)) {
      if (!origin) origin = occurrence.city;
      else if (!destination) destination = occurrence.city;
    } else if (DEST_HINT.test(occurrence.before)) {
      if (!destination) destination = occurrence.city;
      else if (!origin) origin = occurrence.city;
    } else if (!origin && !destination) {
      origin = occurrence.city;
    } else if (origin && !destination) {
      destination = occurrence.city;
    }
  }
  return { origin, destination };
}

const FAQ: Array<{ keys: RegExp; answer: string }> = [
  {
    keys: /bagage|colis|valise|sac/,
    answer:
      "**Bagages** — Chaque billet inclut 20 kg en soute (30 kg chez Touristique Express et Aurore Premium). Bagage supplémentaire : 1 000 FCFA/kg réglé à l'embarquement. Les colis non accompagnés voyagent avec un bordereau QR séparé, remis au chauffeur et au destinataire.",
  },
  {
    keys: /rembourse|annul|report/,
    answer:
      "**Annulation & remboursement** — Annulation gratuite jusqu'à 24 h avant le départ (remboursement 100 % sur votre Mobile Money sous 48 h). Entre 24 h et 3 h avant le départ : 70 % remboursés. Moins de 3 h : report possible une seule fois, sans frais. La caution numérique déposée par chaque agence garantit ces remboursements.",
  },
  {
    keys: /paiement|payer|mtn|momo|orange money|carte|mobile money|cinetpay/,
    answer:
      "**Paiement** — MTN Mobile Money, Orange Money et carte bancaire via CinetPay. Vous recevez un reçu instantané par SMS, même sans connexion internet. Aucun paiement hors de l'application : c'est ce qui élimine les faux billets et les litiges.",
  },
  {
    keys: /qr|scan|embarqu|billet|ticket/,
    answer:
      "**Embarquement** — Un QR code unique par passager, généré après paiement. Il est scanné à l'entrée du bus avec la photo prise à la réservation (vérification biométrique légère). Personne ne peut voyager avec le ticket d'un autre.",
  },
  {
    keys: /horaire|heure|retard|depart/,
    answer:
      "**Horaires** — Les heures affichées sont celles des agences, vérifiées par le classement mensuel de ponctualité. Rappel automatique 24 h avant le départ, puis notification d'embarquement 45 minutes avant. Présentez-vous 30 minutes avant.",
  },
  {
    keys: /fidelite|points|reward|gratuit|abonnement|frequent/,
    answer:
      "**AfriRewards** — 64 points par voyage, et le 10ème trajet est offert. L'abonnement « Voyageur fréquent » (2 500 FCFA/mois) ajoute −10 % automatiques et l'accès aux zones premium 24 h avant tout le monde.",
  },
  {
    keys: /sos|urgence|securite|danger|accident|position gps/,
    answer:
      "**Sécurité** — Bouton SOS discret pendant le voyage : position GPS envoyée aux secours et à votre contact de confiance. Alerte accident automatique si le bus est immobilisé plus de 15 minutes en pleine route. Fiche numérique du bus accessible aux forces de l'ordre.",
  },
  {
    keys: /zone|avant|arriere|milieu|complet|liste d.?attente/,
    answer:
      "**Zones du bus** — Le bus est découpé en trois zones (avant, milieu, arrière) avec le nombre exact de places libres en temps réel. Si une zone est complète, elle se ferme et propose une compensation (réduction ou embarquement prioritaire). Vous pouvez vous inscrire sur la liste d'attente d'une zone précise : SMS automatique dès qu'une place se libère.",
  },
  {
    keys: /repas|manger|nutrition|arret|pipi|toilette/,
    answer:
      "**Arrêts & repas** — Chaque trajet affiche ses arrêts : heure estimée, durée, toilettes, restaurant, boutique, eau. Commandez votre repas avant le départ : le restaurant partenaire connaît le nombre de passagers et l'heure d'arrivée, votre plat est prêt. La plateforme prend une commission, le prix reste identique pour vous.",
  },
  {
    keys: /co-?voiturage|fusion|partage de recette|agence ensemble/,
    answer:
      "**Co-voiturage inter-agences** — Quand deux agences ont peu de passagers sur le même corridor, elles fusionnent dans un seul bus et partagent la recette. Moins de bus à moitié vides, plus de départs maintenus, moins de CO₂.",
  },
  {
    keys: /assurance/,
    answer:
      "**Assurance voyage** — Option à 500 FCFA par billet : couverture accident, vol de bagage et remboursement en cas d'annulation médicale. Activable en un geste avant le paiement.",
  },
  {
    keys: /pourboire|chauffeur|tip/,
    answer:
      "**Pourboire numérique** — À l'arrivée, vous pouvez laisser un pourboire au chauffeur via Mobile Money (500 / 1 000 / 2 000 FCFA). 100 % reversé, visible dans son historique de notes.",
  },
];

function lite(t: TripResult) {
  return {
    id: t.id,
    departAt: t.departAt,
    arriveAt: t.arriveAt,
    priceFcfa: t.priceFcfa,
    safetyScore: t.safetyScore,
    seatsFree: t.seatsFree,
    origin: t.origin,
    destination: t.destination,
    agencyName: t.agency.name,
    agencyInitials: t.agency.initials,
    agencyColor: t.agency.color,
    certified: t.agency.certified,
    rating: t.agency.rating,
    vehicleLabel: t.vehicle.label,
    amenities: t.vehicle.amenities,
    zones: t.zones,
  };
}

export async function askAssistant(message: string, userId: number | null): Promise<AssistantReply> {
  await ensureSeeded();
  const text = norm(message);
  const names = await cityNames();
  const { origin: parsedOrigin, destination: parsedDestination } = extractRoute(text, names);
  const found = [parsedOrigin, parsedDestination].filter((city): city is string => Boolean(city));
  const { date, label: dateLabel } = parseDate(text);
  const constraint = parseArrivalConstraint(text);
  const passengers = parsePassengers(text);

  let user = null as null | typeof users.$inferSelect;
  if (userId) {
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    user = rows[0] ?? null;
  }
  const memory: string[] = [];
  if (user) {
    if (user.seatPreference) memory.push(`Siège préféré : ${user.seatPreference}`);
    if (user.favoriteAgency) memory.push(`Agence favorite : ${user.favoriteAgency}`);
    if (user.frequentMember) memory.push("Statut Voyageur fréquent actif (zones premium 24 h avant)");
    if (user.trustedContactName) memory.push(`Contact de confiance : ${user.trustedContactName}`);
  }

  const cheap = /moins cher|pas cher|petit prix|budget|economique|tarif le plus bas/.test(text);
  const fast = /plus rapide|le plus court|vite|rapidite/.test(text);
  const safetyAsk = /securite|score|risque|danger|prudent|accident/.test(text);
  const searchIntent = found.length > 0 || /trajet|bus|voyage|aller|partir|reserver|recherche|depart/.test(text);

  if (searchIntent && found.length > 0) {
    const origin = parsedOrigin;
    const destination = parsedDestination;
    const routeLabel =
      origin && destination
        ? `${origin} → ${destination}`
        : origin
          ? `depuis ${origin}`
          : destination
            ? `vers ${destination}`
            : "sur le réseau";
    const results = await searchTrips({
      from: origin,
      to: destination,
      date,
      passengers: passengers ?? 1,
      sort: cheap ? "prix" : fast ? "duree" : safetyAsk ? "securite" : "horaire",
    });

    let filtered = results;
    if (constraint.hour !== undefined) {
      const limit = constraint.hour * 60 + (constraint.minute ?? 0);
      filtered = results.filter((r) => {
        const arrival = r.arriveAt.getHours() * 60 + r.arriveAt.getMinutes();
        const departure = r.departAt.getHours() * 60 + r.departAt.getMinutes();
        if (constraint.kind === "before") return arrival <= limit;
        if (constraint.kind === "after") return departure >= limit;
        return Math.abs(departure - limit) <= 90;
      });
      if (filtered.length === 0 && results.length) {
        const earliest = [...results].sort((a, b) => a.arriveAt.getTime() - b.arriveAt.getTime()).slice(0, 3);
        const best = earliest[0];
        return {
          intent: "constraint-unmet",
          text: [
            `Aucun départ${dateLabel ? ` ${dateLabel}` : ""}${destination ? ` vers ${destination}` : origin ? ` depuis ${origin}` : ""} ne permet d'arriver ${constraint.kind === "before" ? `avant ${constraint.label}` : `après ${constraint.label}`} — le trajet dure ${durationLabel(best.departAt, best.arriveAt)} et les premiers bus partent à l'aube.`,
            `Le plus tôt possible : départ **${fmtTime(best.departAt)}** de ${best.origin} avec **${best.agency.name}**, arrivée **${fmtTime(best.arriveAt)}** (${fcfa(best.priceFcfa)}, score sécurité ${best.safetyScore}/100).`,
            constraint.kind === "before"
              ? "Deux options concrètes : partir la veille au soir (départs de nuit 21 h – 22 h, vous arrivez au petit matin) ou viser une contrainte plus large. Je peux chercher les départs de la veille si vous me donnez la date."
              : "Dites-moi si vous préférez un départ de nuit ou un bus de journée.",
          ].join("\n\n"),
          trips: earliest.map(lite),
          suggestions: ["Départs de la veille au soir", "Trajet le plus rapide", "Le moins cher demain", "Voir tous les départs"],
          memory: memory.length ? memory : undefined,
        };
      }
    }
    const top = filtered.slice(0, 4);

    if (top.length === 0) {
      return {
        intent: "search-empty",
        text: `Je n'ai trouvé aucun départ ${routeLabel}${dateLabel ? ` ${dateLabel}` : ""}. Essayez une autre date — ou dites-moi « prochaine disponibilité » et je regarde les 6 prochains jours.`,
        suggestions: ["Prochaine disponibilité", "Autres agences", "Voir le classement sécurité"],
      };
    }

    const best = top[0];
    const advice: string[] = [];
    if (constraint.kind === "before" && constraint.label) {
      advice.push(
        `Pour être à ${destination ?? best.destination} avant ${constraint.label}, je vous recommande le départ de **${fmtTime(best.departAt)}** depuis ${best.origin} avec **${best.agency.name}** : arrivée estimée **${fmtTime(best.arriveAt)}** (${durationLabel(best.departAt, best.arriveAt)} de route, ${best.distanceKm} km). Score sécurité ${best.safetyScore}/100, ${best.seatsFree} places libres.`,
      );
    } else {
      advice.push(
        `Le meilleur compromis ${routeLabel}${dateLabel ? ` ${dateLabel}` : ""} : départ de ${best.origin} à **${fmtTime(best.departAt)}** avec **${best.agency.name}**, arrivée ${best.destination} à **${fmtTime(best.arriveAt)}**, **${fcfa(best.priceFcfa)}**, score sécurité **${best.safetyScore}/100**.`,
      );
    }
    if (best.departAt.getHours() <= 7) advice.push("💡 Ce départ matinal évite les embouteillages de l'entrée de ville et les ralentissements du marché.");
    if (best.departAt.getHours() >= 21) advice.push("🌙 Départ de nuit : vous arrivez frais le matin, et le tarif est souvent plus doux.");
    if (cheap) {
      const cheapest = [...results].sort((a, b) => a.priceFcfa - b.priceFcfa)[0];
      advice.push(`💰 L'option la moins chère est ${cheapest.agency.name} à ${fcfa(cheapest.priceFcfa)} (départ ${fmtTime(cheapest.departAt)}).`);
    }
    if (fast) {
      const quickest = [...results].sort(
        (a, b) => a.arriveAt.getTime() - a.departAt.getTime() - (b.arriveAt.getTime() - b.departAt.getTime()),
      )[0];
      advice.push(`⚡ Le plus rapide : ${quickest.agency.name}, ${durationLabel(quickest.departAt, quickest.arriveAt)}.`);
    }
    if (safetyAsk) {
      const safest = [...results].sort((a, b) => b.safetyScore - a.safetyScore)[0];
      advice.push(`🛡️ Le score sécurité le plus élevé est ${safest.safetyScore}/100 (${safest.agency.name}) — ${safest.telemetry ? `${safest.telemetry.overspeed} dépassement de vitesse et ${safest.telemetry.hardBrakes} freinages brusques sur les 30 derniers trajets` : "telemetry stable"}.`);
    }
    if (passengers && passengers >= 3) {
      advice.push(`👨‍👩‍👧‍👦 Pour ${passengers} passagers, activez le mode « voyage groupé » : −${best.groupDiscountPct} % automatiques et places côte à côte garanties.`);
    }
    if (user?.frequentMember) advice.push("⭐ Votre statut Voyageur fréquent vous donne accès aux zones avant 24 h avant l'ouverture au grand public.");
    const freeZones = Object.entries(best.zones).filter(([, z]) => z.free > 0).map(([k, z]) => `${k} (${z.free}/${z.total})`);
    if (freeZones.length) advice.push(`Places disponibles par zone : ${freeZones.join(", ")}.`);

    advice.push("Souhaitez-vous que je vous emmène à la réservation ?");

    return {
      intent: "search",
      text: advice.join("\n\n"),
      trips: top.map(lite),
      suggestions: [
        `Le moins cher ${routeLabel}`,
        `Le plus rapide ${routeLabel}`,
        "Quel est le score sécurité ?",
        "Politique de bagages et remboursement",
      ],
      memory: memory.length ? memory : undefined,
    };
  }

  for (const entry of FAQ) {
    if (entry.keys.test(text)) {
      return {
        intent: "faq",
        text: entry.answer,
        suggestions: ["Comment payer ?", "Annuler un billet", "Chercher un trajet Douala → Yaoundé"],
        memory: memory.length ? memory : undefined,
      };
    }
  }

  if (/agence/.test(text) && cheap) {
    const rows = await db.select().from(agencies).orderBy(agencies.rating);
    const cheapestAgency = rows[rows.length - 1];
    return {
      intent: "agency-cheap",
      text: `L'agence la plus abordable du réseau ce mois-ci est **${rows[0]?.name ?? cheapestAgency?.name}** sur les grandes lignes, mais comparez toujours le score sécurité affiché sur le trajet : un billet 1 500 FCFA moins cher ne vaut pas un score de 61/100.`,
      suggestions: ["Voir le classement mensuel", "Trajets les moins chers demain"],
    };
  }

  if (/classement|meilleure agence|top agence|ranking/.test(text)) {
    const rows = await db.select().from(agencies).orderBy(agencies.monthlyRank);
    const lines = rows
      .slice(0, 5)
      .map(
        (a, i) =>
          `${i + 1}. **${a.name}** — ponctualité ${a.punctuality} %, sécurité ${a.safety} %, satisfaction ${a.satisfaction} %${a.certified ? " · 🏅 Agence certifiée" : ""}`,
      );
    return {
      intent: "ranking",
      text: `**Classement public mensuel des agences**\n\n${lines.join("\n")}\n\nLe badge « Agence certifiée » est perdu automatiquement au-delà de 8 alertes vitesse dans le mois.`,
      suggestions: ["Trajet le plus sûr demain", "Voir la page sécurité"],
    };
  }

  if (/bonjour|salut|bonsoir|coucou|hello/.test(text)) {
    return {
      intent: "greeting",
      text: `Bonjour${user ? ` ${user.name.split(" ")[0]}` : ""} 👋 Je suis **AfriVoyage IA**. Dites-moi simplement où vous allez et quand — par exemple « Je dois être à Yaoundé avant 9 h demain » — et je compare les agences, les prix, le confort et le score sécurité pour vous.`,
      suggestions: ["Je veux aller à Yaoundé demain", "Trajet Douala → Bafoussam le moins cher", "Politique de remboursement"],
      memory: memory.length ? memory : undefined,
    };
  }

  if (/merci|super|parfait|ok$|d'accord/.test(text)) {
    return {
      intent: "ack",
      text: "Avec plaisir 🙌 Je reste là si vous voulez comparer un autre trajet, vérifier un score sécurité ou commander un repas pour un arrêt.",
      suggestions: ["Chercher un autre trajet", "Mes réservations", "Comment fonctionne le SOS ?"],
    };
  }

  const trending = await searchTrips({ sort: "horaire" });
  const sample = trending.slice(0, 3);
  return {
    intent: "fallback",
    text: `Je peux vous aider sur : recherche de trajets, comparaison de prix et d'agences, choix de siège par zone, arrêts repas, sécurité, bagages, remboursement, AfriRewards et réservation.\n\nEssayez : « **Je dois être à Yaoundé avant 9h demain** ».\n\nEn ce moment les départs les plus consultés : ${sample
      .map((t) => `${t.origin} → ${t.destination} (${fmtTime(t.departAt)}, ${fcfa(t.priceFcfa)})`)
      .join(", ")}.`,
    suggestions: ["Aller à Douala demain", "Trajet le plus sûr", "Repas à l'arrêt", "Annuler un billet"],
    memory: memory.length ? memory : undefined,
  };
}

export function relativeDayLabel(date: Date) {
  return relativeDay(date);
}
