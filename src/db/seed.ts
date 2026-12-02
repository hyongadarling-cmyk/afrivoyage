import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  agencies,
  blacklist,
  bookings,
  branches,
  cities,
  events,
  mealOrders,
  partners,
  notifications,
  payments,
  reviews,
  safetyEvents,
  seats,
  subscriptions,
  tickets,
  trips,
  users,
  vehicles,
  waitlist,
  type TripStop,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { CITY_IMAGES, MEDIA } from "@/lib/media";

/* Deterministic PRNG so every sandbox gets the same demo dataset. */
function makeRandom(seed: number) {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}
const rand = makeRandom(20260718);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));

const CITY_SEED = [
  { name: "Douala", region: "Littoral", blurb: "Capitale économique, port et nuit chaude", popularity: 10, mapX: 22, mapY: 62 },
  { name: "Yaoundé", region: "Centre", blurb: "Capitale politique aux sept collines", popularity: 10, mapX: 48, mapY: 60 },
  { name: "Bafoussam", region: "Ouest", blurb: "Cœur Bamoun, marchés et montagnes", popularity: 8, mapX: 34, mapY: 38 },
  { name: "Kribi", region: "Sud", blurb: "Plage, chutes de la Lobé, poisson braisé", popularity: 7, mapX: 30, mapY: 84 },
  { name: "Buéa", region: "Sud-Ouest", blurb: "Au pied du mont Cameroun", popularity: 6, mapX: 14, mapY: 52 },
  { name: "Bamenda", region: "Nord-Ouest", blurb: "Hauteurs vertes et culture anglophone", popularity: 6, mapX: 22, mapY: 22 },
  { name: "Limbé", region: "Sud-Ouest", blurb: "Sable noir, jardin botanique", popularity: 5, mapX: 10, mapY: 60 },
  { name: "Dschang", region: "Ouest", blurb: "Ville universitaire, climat frais", popularity: 5, mapX: 28, mapY: 34 },
  { name: "Garoua", region: "Nord", blurb: "Porte du grand Nord, Bénoué", popularity: 4, mapX: 58, mapY: 10 },
  { name: "Bertoua", region: "Est", blurb: "Forêt dense et routes rouges", popularity: 3, mapX: 76, mapY: 62 },
  { name: "Ebolowa", region: "Sud", blurb: "Cacao, calme et fraîcheur", popularity: 3, mapX: 46, mapY: 82 },
  { name: "Maroua", region: "Extrême-Nord", blurb: "Sahel, artisanat et marchés", popularity: 3, mapX: 70, mapY: 4 },
] as const;

const AGENCY_SEED = [
  {
    name: "General Express Voyages",
    slug: "general-express",
    initials: "GE",
    color: "#FF6E00",
    city: "Douala",
    tagline: "La référence des lignes Douala – Yaoundé",
    description:
      "Flotte récente, chauffeurs formés à la conduite défensive et départs à l'heure depuis 2011. Salles d'embarquement climatisées à Douala (Bonanjo) et Yaoundé (Mvan).",
    rating: 4.8,
    reviewCount: 1284,
    certified: true,
    cautionFcfa: 5000000,
    punctuality: 94,
    safety: 96,
    satisfaction: 92,
    speedAlerts: 1,
    boostLevel: 2,
    monthlyRank: 1,
  },
  {
    name: "Finex Voyages",
    slug: "finex-voyages",
    initials: "FX",
    color: "#116530",
    city: "Bafoussam",
    tagline: "Spécialiste de l'Ouest et des nuits Bafoussam",
    description:
      "Départs nocturnes vers Douala et Yaoundé, cars VIP 2+1 avec repose-pieds. Arrêt nutrition partenaire Chez Mama Nguena à Bangangté.",
    rating: 4.7,
    reviewCount: 942,
    certified: true,
    cautionFcfa: 3500000,
    punctuality: 90,
    safety: 91,
    satisfaction: 89,
    speedAlerts: 3,
    boostLevel: 1,
    monthlyRank: 2,
  },
  {
    name: "Aurore Premium Lines",
    slug: "aurore-premium",
    initials: "AP",
    color: "#B8860B",
    city: "Douala",
    tagline: "Le salon roulant 2+1, 30 places seulement",
    description:
      "Expérience haut de gamme : sièges cuir inclinables, Wi-Fi fibre, collation servie à bord et chauffeur accompagné d'un copilote de sécurité.",
    rating: 4.9,
    reviewCount: 388,
    certified: true,
    cautionFcfa: 8000000,
    punctuality: 96,
    safety: 98,
    satisfaction: 97,
    speedAlerts: 0,
    boostLevel: 3,
    monthlyRank: 3,
  },
  {
    name: "Touristique Express",
    slug: "touristique-express",
    initials: "TE",
    color: "#1D6FA5",
    city: "Yaoundé",
    tagline: "Le Sud, Kribi et Ebolowa à prix doux",
    description:
      "Agence familiale de Yaoundé, spécialisée sur les lignes du Sud. Bagages généreux (30 kg) et arrêt plage à Kribi sur demande.",
    rating: 4.5,
    reviewCount: 611,
    certified: true,
    cautionFcfa: 2000000,
    punctuality: 84,
    safety: 86,
    satisfaction: 88,
    speedAlerts: 4,
    boostLevel: 0,
    monthlyRank: 4,
  },
  {
    name: "Buca Voyages",
    slug: "buca-voyages",
    initials: "BV",
    color: "#7B4FBF",
    city: "Buéa",
    tagline: "Le Sud-Ouest toutes les deux heures",
    description:
      "Navettes fréquentes Buéa – Douala – Limbé, minibus climatisés et cars 50 places sur les grandes lignes.",
    rating: 4.3,
    reviewCount: 402,
    certified: false,
    cautionFcfa: 1000000,
    punctuality: 78,
    safety: 81,
    satisfaction: 82,
    speedAlerts: 7,
    boostLevel: 0,
    monthlyRank: 5,
  },
  {
    name: "Étoile du Nord Transports",
    slug: "etoile-du-nord",
    initials: "EN",
    color: "#C0392B",
    city: "Garoua",
    tagline: "Le grand Nord, longues distances",
    description:
      "Lignes Garoua – Maroua – Yaoundé de nuit. Badge certifié suspendu ce mois-ci après plusieurs alertes vitesse en zone dangereuse.",
    rating: 3.9,
    reviewCount: 176,
    certified: false,
    cautionFcfa: 500000,
    punctuality: 68,
    safety: 61,
    satisfaction: 70,
    speedAlerts: 19,
    boostLevel: 0,
    monthlyRank: 6,
  },
] as const;

const FLEET = [
  { label: "Car VIP 2+1", category: "VIP+", capacity: 30, columns: 3, amenities: ["clim", "wifi", "usb", "tv", "inclinaison", "calePied", "eau"] },
  { label: "Autocar Confort 2+2", category: "VIP", capacity: 44, columns: 4, amenities: ["clim", "wifi", "usb", "inclinaison", "soutes"] },
  { label: "Bus Express 2+2", category: "Standard", capacity: 52, columns: 4, amenities: ["clim", "usb", "soutes"] },
  { label: "Minibus Climatisé", category: "Standard", capacity: 28, columns: 4, amenities: ["clim", "usb"] },
] as const;

const DRIVERS = [
  { name: "Samuel Ndongo", since: "2014", rating: 4.9, trips: 1420 },
  { name: "Ibrahim Sakini", since: "2011", rating: 4.8, trips: 1980 },
  { name: "Jean-Paul Fosso", since: "2017", rating: 4.7, trips: 860 },
  { name: "Alain Mbarga", since: "2019", rating: 4.6, trips: 540 },
  { name: "Rachel Tchetgen", since: "2016", rating: 4.9, trips: 1105 },
  { name: "Ousmanou Bello", since: "2013", rating: 4.2, trips: 1330 },
  { name: "Patrick Biya", since: "2020", rating: 4.5, trips: 320 },
] as const;

const CORRIDORS = [
  { from: "Douala", to: "Yaoundé", km: 243, minutes: 255, price: 12000, frequency: 3 },
  { from: "Yaoundé", to: "Douala", km: 243, minutes: 255, price: 12000, frequency: 3 },
  { from: "Douala", to: "Bafoussam", km: 253, minutes: 285, price: 11000, frequency: 2 },
  { from: "Bafoussam", to: "Douala", km: 253, minutes: 285, price: 11000, frequency: 2 },
  { from: "Yaoundé", to: "Bafoussam", km: 300, minutes: 330, price: 13000, frequency: 1 },
  { from: "Douala", to: "Kribi", km: 165, minutes: 195, price: 8000, frequency: 1 },
  { from: "Kribi", to: "Douala", km: 165, minutes: 195, price: 8000, frequency: 1 },
  { from: "Douala", to: "Buéa", km: 92, minutes: 120, price: 5000, frequency: 2 },
  { from: "Buéa", to: "Douala", km: 92, minutes: 120, price: 5000, frequency: 2 },
  { from: "Douala", to: "Limbé", km: 105, minutes: 140, price: 5500, frequency: 1 },
  { from: "Douala", to: "Bamenda", km: 330, minutes: 390, price: 16000, frequency: 1 },
  { from: "Bamenda", to: "Douala", km: 330, minutes: 390, price: 16000, frequency: 1 },
  { from: "Yaoundé", to: "Bertoua", km: 350, minutes: 400, price: 15000, frequency: 1 },
  { from: "Yaoundé", to: "Ebolowa", km: 170, minutes: 200, price: 7000, frequency: 1 },
  { from: "Douala", to: "Dschang", km: 320, minutes: 360, price: 13000, frequency: 1 },
  { from: "Yaoundé", to: "Garoua", km: 750, minutes: 720, price: 32000, frequency: 1 },
] as const;

const STOP_TOWNS = ["Édéa", "Nkongsamba", "Matomb", "Mengong", "Nomayos", "Tiko", "Mbanga", "Foumbot", "Bangangté", "Akom II"] as const;

function buildStops(minutes: number): TripStop[] {
  const stops: TripStop[] = [];
  const first = pick(STOP_TOWNS);
  if (minutes >= 150) {
    stops.push({
      name: `Relais routier de ${first}`,
      kind: "pipi",
      etaMin: Math.round(minutes * 0.38),
      durationMin: 15,
      amenities: ["Toilettes propres", "Eau", "Boutique"],
    });
  }
  if (minutes >= 220) {
    stops.push({
      name: `Chez Mama ${pick(["Nguena", "Aïcha", "Bikoko", "Sow"])}`,
      kind: "nutrition",
      etaMin: Math.round(minutes * 0.58),
      durationMin: 35,
      amenities: ["Restaurant", "Toilettes", "Wi-Fi", "Eau"],
      restaurant: `Chez Mama ${pick(["Nguena", "Aïcha"])}`,
    });
  }
  if (minutes >= 380) {
    stops.push({
      name: `Escale technique ${pick(STOP_TOWNS)}`,
      kind: "escale",
      etaMin: Math.round(minutes * 0.78),
      durationMin: 20,
      amenities: ["Relais chauffeur", "Toilettes", "Café"],
    });
  }
  return stops;
}

function seatRows(capacity: number, columns: number) {
  const rows = Math.ceil(capacity / columns);
  const letters = "ABCDEFGHIJKLMN".slice(0, rows);
  const list: Array<{
    label: string;
    row: number;
    col: number;
    zone: string;
    premium: boolean;
    side: string;
    status: string;
  }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 1; c <= columns; c += 1) {
      const zone = r < Math.ceil(rows * 0.3) ? "avant" : r >= Math.floor(rows * 0.78) ? "arriere" : "milieu";
      list.push({
        label: `${letters[r]}${c}`,
        row: r + 1,
        col: c,
        zone,
        premium: zone === "avant",
        side: c === 1 || c === columns ? "fenetre" : "couloir",
        status: rand() < 0.34 ? "booked" : "free",
      });
    }
  }
  return list;
}

async function runSeed() {
  /* ------------------------------ cities ------------------------- */
  const cityRows = await db
    .insert(cities)
    .values(
      CITY_SEED.map((c) => ({
        name: c.name,
        region: c.region,
        country: "Cameroun",
        blurb: c.blurb,
        popularity: c.popularity,
        mapX: c.mapX,
        mapY: c.mapY,
        image: CITY_IMAGES[c.name] ?? MEDIA.roadHills,
      })),
    )
    .returning({ id: cities.id, name: cities.name });
  const cityId = new Map(cityRows.map((r) => [r.name, r.id]));

  /* ------------------------------ users -------------------------- */
  const travelerHash = hashPassword("demo1234");
  const agencyHash = hashPassword("agence1234");

  const travelerRows = await db
    .insert(users)
    .values([
      {
        name: "Parvel Hyonga",
        email: "parvel@afrivoyage.cm",
        phone: "+237 6 99 00 11 22",
        passwordHash: travelerHash,
        role: "traveler",
        loyaltyPoints: 640,
        tripsCount: 7,
        frequentMember: true,
        seatPreference: "fenetre",
        favoriteAgency: "General Express Voyages",
        trustedContactName: "Maman Rosine",
        trustedContactPhone: "+237 6 77 45 12 09",
        selfieRef: "SLF-7741",
      },
      {
        name: "Aïcha Nour",
        email: "aicha@afrivoyage.cm",
        phone: "+237 6 55 21 87 40",
        passwordHash: travelerHash,
        role: "traveler",
        loyaltyPoints: 120,
        tripsCount: 2,
        seatPreference: "couloir",
      },
      {
        name: "Serge Kamga",
        email: "serge@afrivoyage.cm",
        phone: "+237 6 91 33 74 18",
        passwordHash: travelerHash,
        role: "traveler",
        loyaltyPoints: 30,
        tripsCount: 1,
      },
    ])
    .returning({ id: users.id, email: users.email });
  const travelerId = travelerRows.find((r) => r.email === "parvel@afrivoyage.cm")!.id;

  /* ----------------------------- agencies ------------------------ */
  const agencyRows = await db
    .insert(agencies)
    .values(AGENCY_SEED.map((a) => ({ ...a })))
    .returning({ id: agencies.id, slug: agencies.slug });
  const agencyIdBySlug = new Map(agencyRows.map((r) => [r.slug, r.id]));
  const agencyIds = agencyRows.map((r) => r.id);

  const ownerRows = await db
    .insert(users)
    .values(
      AGENCY_SEED.map((a, index) => ({
        name: `Direction ${a.name}`,
        email: `contact@${a.slug}.cm`,
        phone: `+237 6 ${between(50, 99)} ${between(10, 99)} ${between(10, 99)} ${between(10, 99)}`,
        passwordHash: agencyHash,
        role: "agency",
        agencyId: agencyIds[index],
      })),
    )
    .returning({ id: users.id });
  await db
    .update(agencies)
    .set({ ownerId: ownerRows[0].id })
    .where(eq(agencies.id, agencyIds[0]));

  /* ----------------------------- vehicles ------------------------ */
  const vehicleRows: Array<{
    id: number;
    agencyId: number;
    label: string;
    category: string;
    plate: string;
    capacity: number;
    columns: number;
    amenities: string[];
    driverName: string;
    driverRating: number;
    driverTrips: number;
    driverSince: string;
  }> = [];
  for (const [index, agency] of AGENCY_SEED.entries()) {
    const count = index === 2 ? 2 : 3;
    for (let v = 0; v < count; v += 1) {
      const template = FLEET[(index + v) % FLEET.length];
      const driver = DRIVERS[(index * 2 + v) % DRIVERS.length];
      const plate = `CE ${between(1000, 9999)} ${pick(["A", "B", "C", "D", "E"])}`;
      const [created] = await db
        .insert(vehicles)
        .values({
          agencyId: agencyIds[index],
          label: template.label,
          category: template.category,
          plate,
          capacity: template.capacity,
          columns: template.columns,
          amenities: [...template.amenities],
          driverName: driver.name,
          driverPhone: `+237 6 ${between(50, 99)} ${between(10, 99)} ${between(10, 99)} ${between(10, 99)}`,
          driverRating: driver.rating,
          driverTrips: driver.trips,
          driverSince: driver.since,
          driverPhoto: MEDIA.driver,
          fatigueAlerts: agency.certified ? between(0, 1) : between(2, 6),
        })
        .returning({ id: vehicles.id });
      vehicleRows.push({
        id: created.id,
        agencyId: agencyIds[index],
        label: template.label,
        category: template.category,
        plate,
        capacity: template.capacity,
        columns: template.columns,
        amenities: [...template.amenities],
        driverName: driver.name,
        driverRating: driver.rating,
        driverTrips: driver.trips,
        driverSince: driver.since,
      });
    }
  }

  /* --------------------- guichets : villes & zones ---------------- */
  const CITY_ZONES: Record<string, string[]> = {
    Douala: ["Bonanjo", "Akwa", "Bonamoussadi", "Ndokoti", "Deïdo", "Bonabéri"],
    Yaoundé: ["Mvan", "Bastos", "Mokolo", "Nkolndongo", "Essos", "Odza"],
    Bafoussam: ["Djeleng", "Tamdja", "Baleng", "Koleng"],
    Kribi: ["Centre-ville", "Kribi Plage", "Londji"],
    Buéa: ["Molyko", "Great Soppo", "Mile 16"],
    Bamenda: ["Nkwen", "Up Station", "Mile 2"],
    Limbé: ["Down Beach", "Bota", "Mile 2"],
    Dschang: ["Foto", "Centre-ville", "Foréké-Dschang"],
    Garoua: ["Djamboutou", "Pitoa", "Centre-ville"],
    Bertoua: ["Nkolbikon", "Centre-ville", "Mokolo"],
    Ebolowa: ["Angalé", "Centre-ville", "Nko'ovos"],
    Maroua: ["Kongola", "Pitoaré", "Domayo"],
  };
  const COVERAGE = [12, 10, 6, 8, 5, 5];
  const branchPayloads: Array<{
    agencyId: number;
    agencyIndex: number;
    name: string;
    city: string;
    zone: string;
    kind: string;
    address: string;
    phone: string;
    hours: string;
    lat: number;
    lng: number;
    isMain: boolean;
    counters: number;
  }> = [];

  for (const [index, agency] of AGENCY_SEED.entries()) {
    const cityList = CITY_SEED.slice(0, COVERAGE[index]);
    for (const [cityIndex, city] of cityList.entries()) {
      const zones = CITY_ZONES[city.name] ?? ["Centre-ville"];
      const count = index <= 1 ? (cityIndex < 3 ? 3 : 2) : index <= 3 ? (cityIndex < 2 ? 2 : 1) : 1;
      for (let z = 0; z < Math.min(count, zones.length); z += 1) {
        const zone = zones[z];
        const landmark = pick(["la pharmacie du carrefour", "la station-service", "le marché central", "la gare routière", "l'église"]);
        branchPayloads.push({
          agencyId: agencyIds[index],
          agencyIndex: index,
          name: z === 0 && cityIndex < 2 ? `${agency.name} · Gare de ${city.name}` : `${agency.name} — ${zone}`,
          city: city.name,
          zone,
          kind: z === 0 ? "gare" : "guichet",
          address: `${zone}, ${city.name} (face ${landmark})`,
          phone: `+237 6 ${between(50, 99)} ${between(10, 99)} ${between(10, 99)} ${between(10, 99)}`,
          hours: z === 0 ? "04:30 – 22:30" : index <= 2 ? "05:00 – 21:00" : "06:00 – 19:00",
          lat: Number((2.3 + (100 - city.mapY) / 14).toFixed(4)),
          lng: Number((8.7 + city.mapX / 16).toFixed(4)),
          isMain: z === 0 && cityIndex === 0,
          counters: index <= 2 ? between(3, 6) : between(1, 3),
        });
      }
    }
  }

  const branchRows = await db
    .insert(branches)
    .values(
      branchPayloads.map((b) => ({
        agencyId: b.agencyId,
        name: b.name,
        city: b.city,
        zone: b.zone,
        kind: b.kind,
        address: b.address,
        phone: b.phone,
        hours: b.hours,
        lat: b.lat,
        lng: b.lng,
        isMain: b.isMain,
        counters: b.counters,
      })),
    )
    .returning({ id: branches.id });
  const branchByAgencyCity = new Map<string, number>();
  branchPayloads.forEach((payload, index) => {
    const key = `${payload.agencyId}|${payload.city}`;
    if (!branchByAgencyCity.has(key)) branchByAgencyCity.set(key, branchRows[index].id);
  });
  const agencyBranchCoverage = new Map<number, Set<string>>();
  branchPayloads.forEach((payload) => {
    const set = agencyBranchCoverage.get(payload.agencyId) ?? new Set<string>();
    set.add(payload.city);
    agencyBranchCoverage.set(payload.agencyId, set);
  });

  /* ------------------------------ trips -------------------------- */
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tripPayloads: Array<{
    agencyId: number;
    vehicleId: number;
    originCityId: number;
    destCityId: number;
    departAt: Date;
    arriveAt: Date;
    distanceKm: number;
    priceFcfa: number;
    safetyScore: number;
    telemetry: { avgSpeed: number; hardBrakes: number; overspeed: number; deviations: number; hoursNoBreak: number };
    stops: TripStop[];
    coTripAgencyId: number | null;
    coTripRevenueShare: number | null;
    capacity: number;
    columns: number;
    branchId: number;
    arrivalBranchId: number;
  }> = [];

  for (const corridor of CORRIDORS) {
    for (let dayOffset = 0; dayOffset < 6; dayOffset += 1) {
      for (let slot = 0; slot < corridor.frequency; slot += 1) {
        const covering = AGENCY_SEED.map((_, agencyIndex) => agencyIndex).filter((agencyIndex) => {
          const citiesServed = agencyBranchCoverage.get(agencyIds[agencyIndex]);
          return citiesServed?.has(corridor.from) && citiesServed?.has(corridor.to);
        });
        const pool = covering.length ? covering : [0];
        const agencyIndex = pool[(CORRIDORS.indexOf(corridor) * 3 + dayOffset + slot) % pool.length];
        const agencyMeta = AGENCY_SEED[agencyIndex];
        const agencyRef = agencyIds[agencyIndex];
        const branchId = branchByAgencyCity.get(`${agencyRef}|${corridor.from}`) ?? branchRows[0].id;
        const arrivalBranchId = branchByAgencyCity.get(`${agencyRef}|${corridor.to}`) ?? branchId;
        const vehicle = vehicleRows.filter((v) => v.agencyId === agencyRef)[slot % 3] ?? vehicleRows[0];
        const hour = slot === 0 ? pick([5, 6, 7]) : slot === 1 ? pick([11, 12, 13]) : pick([17, 18, 21, 22]);
        const departAt = new Date(today);
        departAt.setDate(today.getDate() + dayOffset);
        departAt.setHours(hour, pick([0, 15, 30, 45]), 0, 0);
        const arriveAt = new Date(departAt.getTime() + corridor.minutes * 60000);
        const price = corridor.price + (agencyMeta.certified ? between(-500, 2500) : between(-1500, 500));
        const safetyScore = Math.max(
          52,
          Math.min(99, Math.round(agencyMeta.safety + between(-6, 5) - (hour >= 22 || hour <= 4 ? 5 : 0))),
        );
        tripPayloads.push({
          agencyId: agencyRef,
          vehicleId: vehicle.id,
          originCityId: cityId.get(corridor.from)!,
          destCityId: cityId.get(corridor.to)!,
          departAt,
          arriveAt,
          distanceKm: corridor.km,
          priceFcfa: Math.round(price / 500) * 500,
          safetyScore,
          telemetry: {
            avgSpeed: between(62, 96),
            hardBrakes: agencyMeta.certified ? between(0, 4) : between(3, 14),
            overspeed: agencyMeta.certified ? between(0, 2) : between(2, 16),
            deviations: between(0, agencyMeta.certified ? 1 : 3),
            hoursNoBreak: Math.max(1, Math.round(corridor.minutes / 60 / 2)),
          },
          stops: buildStops(corridor.minutes),
          coTripAgencyId: null,
          coTripRevenueShare: null,
          capacity: vehicle.capacity,
          columns: vehicle.columns,
          branchId,
          arrivalBranchId,
        });
      }
    }
  }

  /* Co-voiturage inter-agences : deux agences fusionnent un départ peu rempli */
  const coIndexes = [12, 31, 47].filter((i) => i < tripPayloads.length);
  for (const index of coIndexes) {
    const partner = agencyIds[(AGENCY_SEED.length - 1 - index) % agencyIds.length];
    tripPayloads[index].coTripAgencyId = partner;
    tripPayloads[index].coTripRevenueShare = 50;
  }

  const createdTrips: Array<{ id: number; capacity: number; columns: number; agencyId: number; priceFcfa: number }> = [];
  for (let i = 0; i < tripPayloads.length; i += 20) {
    const chunk = tripPayloads.slice(i, i + 20);
    const inserted = await db
      .insert(trips)
      .values(
        chunk.map((t) => ({
          agencyId: t.agencyId,
          vehicleId: t.vehicleId,
          originCityId: t.originCityId,
          destCityId: t.destCityId,
          departAt: t.departAt,
          arriveAt: t.arriveAt,
          distanceKm: t.distanceKm,
          priceFcfa: t.priceFcfa,
          insuranceFcfa: 500,
          safetyScore: t.safetyScore,
          telemetry: t.telemetry,
          stops: t.stops,
          groupDiscountPct: 10,
          coTripAgencyId: t.coTripAgencyId,
          coTripRevenueShare: t.coTripRevenueShare,
          branchId: t.branchId,
          arrivalBranchId: t.arrivalBranchId,
          status: "scheduled",
        })),
      )
      .returning({ id: trips.id });
    inserted.forEach((row, index) => {
      const source = chunk[index];
      createdTrips.push({
        id: row.id,
        capacity: source.capacity,
        columns: source.columns,
        agencyId: source.agencyId,
        priceFcfa: source.priceFcfa,
      });
    });
  }

  /* ------------------------------ seats -------------------------- */
  const seatPayloads: Array<{
    tripId: number;
    label: string;
    row: number;
    col: number;
    zone: string;
    premium: boolean;
    side: string;
    status: string;
  }> = [];
  for (const trip of createdTrips) {
    for (const seat of seatRows(trip.capacity, trip.columns)) {
      seatPayloads.push({ tripId: trip.id, ...seat });
    }
  }
  for (let i = 0; i < seatPayloads.length; i += 400) {
    await db.insert(seats).values(seatPayloads.slice(i, i + 400));
  }

  /* ------------------------- demo bookings ----------------------- */
  const upcomingDouala = createdTrips.find(
    (t) => t.agencyId === agencyIds[0] && t.priceFcfa > 0,
  )!;
  const demoSeats = await db
    .select()
    .from(seats)
    .where(eq(seats.tripId, upcomingDouala.id));
  const freeFront = demoSeats.filter((s) => s.zone === "avant" && s.side === "fenetre")[0] ?? demoSeats[0];

  const [demoBooking] = await db
    .insert(bookings)
    .values({
      ref: "AV-DEMO0001",
      userId: travelerId,
      tripId: upcomingDouala.id,
      passengerName: "Parvel Hyonga",
      passengerPhone: "+237 6 99 00 11 22",
      selfieRef: "SLF-7741",
      seatLabels: [freeFront.label],
      seatsCount: 1,
      totalFcfa: upcomingDouala.priceFcfa + 500,
      insuranceFcfa: 500,
      commissionFcfa: Math.round(upcomingDouala.priceFcfa * 0.07),
      status: "confirmed",
      paymentMethod: "mtn",
      shareItinerary: true,
      trustedContact: "Maman Rosine · +237 6 77 45 12 09",
      groupBooking: false,
    })
    .returning({ id: bookings.id });

  await db
    .update(seats)
    .set({ status: "booked", bookingId: demoBooking.id })
    .where(eq(seats.id, freeFront.id));
  await db.insert(tickets).values({
    bookingId: demoBooking.id,
    tripId: upcomingDouala.id,
    seatLabel: freeFront.label,
    passengerName: "Parvel Hyonga",
    code: "AVT-DEMO0001-A",
    priorityBoarding: true,
  });
  await db.insert(payments).values({
    bookingId: demoBooking.id,
    method: "mtn",
    amount: upcomingDouala.priceFcfa + 500,
    status: "success",
    transactionRef: "CP-DEMO-000001",
    phone: "+237 6 99 00 11 22",
    smsReceipt:
      "AfriVoyage: votre paiement MTN MoMo de 12 500 FCFA est confirmé. Réservation AV-DEMO0001. Bon voyage !",
  });
  await db.insert(mealOrders).values({
    bookingId: demoBooking.id,
    stopName: "Relais routier d'Édéa",
    restaurant: "Chez Mama Nguena",
    meal: "Poulet DG + jus de bissap",
    priceFcfa: 3500,
    commissionFcfa: 525,
    status: "commande transmise",
  });

  /* ---------------------------- reviews -------------------------- */
  const reviewSeed = [
    { slug: "general-express", rating: 5, author: "Mireille A.", comment: "Partie à 5h30, arrivée 9h45 pile. Siège avant réservé la veille en tant que voyageuse fréquente, un vrai confort." },
    { slug: "general-express", rating: 5, author: "Blaise T.", comment: "QR scanné en 2 secondes, aucune bousculade à l'embarquement. Chauffeur prudent." },
    { slug: "general-express", rating: 4, author: "Nadège K.", comment: "Très bien, mais le Wi-Fi coupe après Édéa." },
    { slug: "aurore-premium", rating: 5, author: "Dr. Essomba", comment: "Le 2+1 vaut chaque franc. Collation servie, prises USB fonctionnelles, silence à bord." },
    { slug: "finex-voyages", rating: 5, author: "Carine M.", comment: "Départ de nuit parfait pour travailler le lendemain à Douala. Repas commandé prêt à Bangangté." },
    { slug: "finex-voyages", rating: 4, author: "Ulrich B.", comment: "Bus confortable, arrêt pipi un peu court." },
    { slug: "touristique-express", rating: 4, author: "Fatima S.", comment: "Prix doux vers Kribi, bagages acceptés sans supplément." },
    { slug: "buca-voyages", rating: 3, author: "Éric N.", comment: "20 minutes de retard au départ de Buéa, sinon correct." },
    { slug: "etoile-du-nord", rating: 2, author: "Anonyme", comment: "Conduite rapide sur la portion Ngaoundéré. J'ai utilisé le bouton SOS discret, l'agence a été alertée." },
    { slug: "etoile-du-nord", rating: 3, author: "Hamadou", comment: "Bus correct mais score sécurité faible, visible avant de réserver. À améliorer." },
    { slug: "aurore-premium", rating: 5, author: "Sylvie D.", comment: "Le copilote de sécurité change tout sur les trajets de nuit." },
    { slug: "general-express", rating: 5, author: "Parvel H.", comment: "10ème voyage offert grâce à AfriRewards. Reçu SMS même sans data, indispensable hors de Douala." },
  ] as const;
  await db.insert(reviews).values(
    reviewSeed.map((r, index) => ({
      agencyId: agencyIdBySlug.get(r.slug)!,
      userId: index % 3 === 0 ? travelerId : null,
      authorName: r.author,
      rating: r.rating,
      comment: r.comment,
      createdAt: new Date(Date.now() - index * 86400000 * 2),
    })),
  );

  /* ------------------------- safety events ----------------------- */
  const alertTrips = createdTrips.filter((t) => t.agencyId === agencyIds[5] || t.agencyId === agencyIds[4]).slice(0, 8);
  await db.insert(safetyEvents).values(
    alertTrips.map((t, index) => ({
      tripId: t.id,
      agencyId: t.agencyId,
      vehiclePlate: vehicleRows.find((v) => v.agencyId === t.agencyId)?.plate ?? "CE 0000 A",
      type: index % 3 === 0 ? "overspeed" : index % 3 === 1 ? "hardBrake" : "fatigue",
      severity: index % 4 === 0 ? "critique" : index % 2 === 0 ? "élevée" : "moyenne",
      location: pick([
        "Descente de Mbanga (zone dangereuse)",
        "Virages de Bangangté",
        "Traversée d'Édéa",
        "Axiale lourde Nkongsamba",
      ]),
      speedKmh: between(88, 129),
      resolved: index % 3 !== 0,
      at: new Date(Date.now() - index * 3600000 * 7),
    })),
  );
  await db.insert(safetyEvents).values([
    {
      tripId: createdTrips[3]?.id ?? null,
      agencyId: agencyIds[0],
      vehiclePlate: vehicleRows[0].plate,
      type: "immobilisation",
      severity: "critique",
      location: "PK 118 Douala – Yaoundé",
      resolved: true,
      at: new Date(Date.now() - 86400000 * 4),
    },
  ]);

  /* ---------------------------- blacklist ------------------------ */
  await db.insert(blacklist).values([
    {
      agencyId: agencyIds[1],
      passengerName: "C. Mekoulou",
      passengerPhone: "+237 6 12 00 45 78",
      reason: "Refus d'embarquement + bagage non déclaré (2 incidents)",
    },
    {
      agencyId: agencyIds[3],
      passengerName: "R. Tang",
      passengerPhone: "+237 6 74 88 21 03",
      reason: "Ticket falsifié détecté au scan biométrique",
    },
  ]);

  /* -------------------------- notifications ---------------------- */
  await db.insert(notifications).values([
    {
      userId: travelerId,
      title: "Rappel de départ dans 24 h",
      body: "Votre bus General Express part demain. Le plan de l'itinéraire a été partagé avec Maman Rosine.",
      kind: "rappel",
      channel: "push + SMS",
    },
    {
      userId: travelerId,
      title: "Place avant libérée 🎉",
      body: "Vous étiez 2ème sur la liste d'attente zone avant du trajet Douala → Yaoundé. La place A2 vient de se libérer : confirmez sous 30 minutes.",
      kind: "waitlist",
      channel: "SMS",
    },
    {
      userId: travelerId,
      title: "AfriRewards : +64 points",
      body: "Votre dernier voyage vous rapproche du 10ème trajet offert. Solde : 640 points.",
      kind: "reward",
    },
    {
      userId: travelerId,
      title: "Arrivée détectée à Yaoundé",
      body: "Vos contacts de confiance ont été prévenus automatiquement de votre entrée en ville.",
      kind: "securite",
    },
  ]);

  /* ---------------------------- waitlist ------------------------- */
  await db.insert(waitlist).values([
    { tripId: createdTrips[5].id, userId: travelerId, zone: "avant", position: 2 },
    { tripId: createdTrips[9].id, userId: travelerId, zone: "milieu", position: 1 },
  ]);

  /* ------------------- logos, couvertures & abonnements agences ---- */
  const px = (id: number, w = 1100, h = 700) =>
    `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${h}`;
  const agencyExtras = [
    { cover: px(37102472), plan: "pro", amount: 50000 },
    { cover: px(29586609), plan: "pro", amount: 50000 },
    { cover: px(18889487), plan: "pro", amount: 50000 },
    { cover: px(5305130), plan: "pro", amount: 50000 },
    { cover: px(5043918), plan: "essentiel", amount: 0 },
    { cover: px(34612274), plan: "essentiel", amount: 0 },
  ];
  for (const [index, extra] of agencyExtras.entries()) {
    const renewsAt = new Date(Date.now() + (18 + index * 3) * 86400000);
    await db
      .update(agencies)
      .set({
        logoStyle: AGENCY_SEED[index].slug,
        coverUrl: extra.cover,
        subscriptionPlan: extra.plan,
        subscriptionStatus: extra.plan === "essentiel" ? "gratuit" : "active",
        subscriptionRenewalAt: renewsAt,
      })
      .where(eq(agencies.id, agencyIds[index]));
    await db.insert(subscriptions).values({
      ownerKind: "agency",
      ownerId: agencyIds[index],
      ownerName: AGENCY_SEED[index].name,
      plan: extra.plan,
      amount: extra.amount,
      status: "active",
      method: "mtn",
      transactionRef: `SUB-SEED-${1000 + index}`,
      perks:
        extra.plan === "reseau"
          ? ["Boost niveau 3", "API partenaires", "Publicité géolocalisée", "Account manager dédié"]
          : extra.plan === "pro"
            ? ["Boost niveau 1", "Alertes conduite temps réel", "Co-voiturage inter-agences", "Statistiques par corridor"]
            : ["Tableau de bord", "Publication de trajets", "Validation QR", "Classement public"],
      renewsAt,
      startedAt: new Date(Date.now() - (12 + index) * 86400000),
    });
  }

  /* ------------------------- partenaires --------------------------- */
  const hotelSeed = [
    { name: "Kribi Beach Lodge", city: "Kribi", price: 45000, rating: 4.7, reviews: 214, image: px(6821435), blurb: "Les pieds dans l'eau, à 6 minutes des chutes de la Lobé", amenities: ["wifi", "clim", "petitDejeuner", "parking", "plage", "navette"], plan: "partenaire", capacity: 42 },
    { name: "Aurore Suites Bonanjo", city: "Douala", price: 65000, rating: 4.8, reviews: 388, image: px(7974839), blurb: "Suites d'affaires au cœur de Bonanjo, navette gare incluse", amenities: ["wifi", "clim", "petitDejeuner", "salle", "navette"], plan: "premium", capacity: 60 },
    { name: "Les Collines de Dschang", city: "Dschang", price: 32000, rating: 4.5, reviews: 96, image: px(297985), blurb: "Air frais de l'Ouest, jardin et cuisine bamoun", amenities: ["wifi", "clim", "restaurant", "parking"], plan: "partenaire", capacity: 28 },
    { name: "Yaoundé Palace Mvan", city: "Yaoundé", price: 55000, rating: 4.4, reviews: 173, image: px(1714976), blurb: "À 400 m de la gare Mvan, idéal correspondances de nuit", amenities: ["wifi", "clim", "petitDejeuner", "salle"], plan: "partenaire", capacity: 74 },
    { name: "Buéa Mountain View", city: "Buéa", price: 28000, rating: 4.6, reviews: 88, image: px(2259226), blurb: "Vue sur le mont Cameroun, départ des randonnées", amenities: ["wifi", "restaurant", "parking", "guide"], plan: "partenaire", capacity: 22 },
    { name: "Camp Bénoué Garoua", city: "Garoua", price: 22000, rating: 4.1, reviews: 41, image: px(258154), blurb: "Paillotes au bord de la Bénoué, étape du grand Nord", amenities: ["restaurant", "parking", "clim"], plan: "essentiel", capacity: 18 },
  ];
  const restoSeed = [
    { name: "Chez Mama Nguena", city: "Bafoussam", stop: "Relais routier de Bangangté", price: 3500, rating: 4.8, reviews: 402, image: px(16627892), blurb: "Poulet DG, ndolé et jus de bissap servis en 12 minutes chrono", plan: "partenaire", capacity: 90 },
    { name: "Le Poisson Braisé d'Édéa", city: "Édéa", stop: "Relais routier d'Édéa", price: 3000, rating: 4.6, reviews: 288, image: px(8352777), blurb: "Tilapia grillé au charbon, bâton de manioc et piment frais", plan: "partenaire", capacity: 120 },
    { name: "Buka Food Court", city: "Douala", stop: null, price: 4500, rating: 4.5, reviews: 156, image: px(5041489), blurb: "Food court de la gare : eruwu, kokoro, fruits de mer", plan: "partenaire", capacity: 150 },
    { name: "Ndolé Palace", city: "Yaoundé", stop: null, price: 4000, rating: 4.7, reviews: 231, image: px(20067063), blurb: "Cuisine béti revisitée, salle climatisée et terrasse", plan: "partenaire", capacity: 80 },
    { name: "Grill de la Falaise", city: "Kribi", stop: "Escale technique de Kribi", price: 5000, rating: 4.4, reviews: 119, image: px(29852479), blurb: "Poissons de mer grillés face à l'Atlantique", plan: "partenaire", capacity: 60 },
    { name: "Tiko Express Buffet", city: "Tiko", stop: "Escale technique de Tiko", price: 2500, rating: 4.2, reviews: 74, image: px(5041489), blurb: "Buffet rapide pour arrêts de 20 minutes, service à la chaîne", plan: "essentiel", capacity: 100 },
  ];

  const partnerRows = await db
    .insert(partners)
    .values([
      ...hotelSeed.map((hotel) => ({
        kind: "hotel",
        name: hotel.name,
        slug: hotel.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        city: hotel.city,
        address: `${hotel.city} centre, Cameroun`,
        image: hotel.image,
        blurb: hotel.blurb,
        description: `${hotel.name} accueille les voyageurs AfriVoyage à destination. Réservation payée dans l'application, commission partenaire ${hotel.plan === "geo" ? 10 : hotel.plan === "route" ? 12 : 15} %, confirmation immédiate par SMS.`,
        rating: hotel.rating,
        reviewCount: hotel.reviews,
        priceFromFcfa: hotel.price,
        amenities: hotel.amenities,
        commissionPct: hotel.plan === "premium" || hotel.plan === "geo" ? 10 : hotel.plan === "route" ? 12 : 15,
        contactName: `Direction ${hotel.name}`,
        contactPhone: `+237 6 ${between(50, 99)} ${between(10, 99)} ${between(10, 99)} ${between(10, 99)}`,
        capacity: hotel.capacity,
        status: "actif",
        plan: hotel.plan === "premium" ? "geo" : hotel.plan === "essentiel" ? "vitrine" : hotel.plan,
        geoLat: 3.5 + Math.random() * 1.2,
        geoLng: 9.6 + Math.random() * 2,
      })),
      ...restoSeed.map((resto) => ({
        kind: "restaurant",
        name: resto.name,
        slug: resto.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        city: resto.city,
        address: `${resto.city}, bord de route nationale`,
        image: resto.image,
        blurb: resto.blurb,
        description: `${resto.name} reçoit le nombre exact de passagers et l'heure d'arrivée du bus avant chaque arrêt. Les commandes passées dans l'app sont prêtes à la descente, service en moins de 15 minutes.`,
        rating: resto.rating,
        reviewCount: resto.reviews,
        priceFromFcfa: resto.price,
        amenities: ["restaurant", "toilettes", "eau", "wifi", "boutique"],
        commissionPct: 15,
        contactName: `Gérance ${resto.name}`,
        contactPhone: `+237 6 ${between(50, 99)} ${between(10, 99)} ${between(10, 99)} ${between(10, 99)}`,
        capacity: resto.capacity,
        status: "actif",
        plan: resto.plan === "essentiel" ? "vitrine" : resto.plan,
        stopServed: resto.stop ?? undefined,
      })),
    ])
    .returning({ id: partners.id, name: partners.name, kind: partners.kind });

  const partnerId = (name: string) => partnerRows.find((row) => row.name === name)?.id ?? null;

  /* abonnements partenaires */
  await db.insert(subscriptions).values(
    partnerRows.map((row, index) => ({
      ownerKind: "partner",
      ownerId: row.id,
      ownerName: row.name,
      plan: index % 3 === 0 ? "geo" : index % 3 === 1 ? "route" : "vitrine",
      amount: index % 3 === 0 ? 45000 : index % 3 === 1 ? 25000 : 10000,
      status: "active",
      method: index % 2 === 0 ? "mtn" : "orange",
      transactionRef: `SUB-PT-${2000 + index}`,
      perks: ["Fiche partenaire", "Paiement dans l'app", "Reçu SMS automatique"],
      renewsAt: new Date(Date.now() + (10 + index) * 86400000),
      startedAt: new Date(Date.now() - (20 + index) * 86400000),
    })),
  );

  /* ---------------------------- événements ------------------------- */
  const day = (offset: number, hour: number) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    date.setHours(hour, 0, 0, 0);
    return date;
  };
  await db.insert(events).values([
    {
      title: "Nuit du Makossa à bord — départ spécial",
      kind: "agence",
      agencyId: agencyIds[0],
      city: "Douala",
      venue: "Gare General Express, Bonanjo",
      startsAt: day(4, 21),
      endsAt: day(5, 3),
      priceFcfa: 18000,
      seatsTotal: 60,
      seatsSold: 41,
      image: px(4218027),
      description:
        "Départ spécial Douala → Yaoundé avec orchestre à bord, collation offerte et arrivée en musique. Billet de bus + événement payés en une seule fois.",
    },
    {
      title: "Portes ouvertes Finex : conduite défensive",
      kind: "agence",
      agencyId: agencyIds[1],
      city: "Bafoussam",
      venue: "Dépôt Finex Voyages",
      startsAt: day(9, 9),
      endsAt: day(9, 15),
      priceFcfa: 0,
      seatsTotal: 200,
      seatsSold: 132,
      image: px(34612274),
      description:
        "Journée gratuite : démonstration du limiteur de vitesse par zone, caméra anti-somnolence, atelier premiers secours. Ouvert aux voyageurs et aux chauffeurs partenaires.",
    },
    {
      title: "Dîner poisson braisé au bord de la Lobé",
      kind: "restaurant",
      partnerId: partnerId("Le Poisson Braisé d'Édéa"),
      city: "Kribi",
      venue: "Plage de la Lobé",
      startsAt: day(6, 19),
      endsAt: day(6, 23),
      priceFcfa: 12000,
      seatsTotal: 80,
      seatsSold: 55,
      image: px(8352777),
      description: "Menu tilapia grillé + bissap, transport retour inclus depuis la gare de Kribi. Commande payée dans l'app.",
    },
    {
      title: "Week-end plage & navette AfriVoyage",
      kind: "hotel",
      partnerId: partnerId("Kribi Beach Lodge"),
      city: "Kribi",
      venue: "Kribi Beach Lodge",
      startsAt: day(12, 16),
      endsAt: day(14, 12),
      priceFcfa: 68000,
      seatsTotal: 40,
      seatsSold: 27,
      image: px(6821435),
      description: "Deux nuits en chambre double, petit-déjeuner, navette depuis la gare de Douala et excursion aux chutes.",
    },
    {
      title: "Concert live Mballa Jazz",
      kind: "hotel",
      partnerId: partnerId("Aurore Suites Bonanjo"),
      city: "Douala",
      venue: "Rooftop Aurore Suites",
      startsAt: day(3, 20),
      endsAt: day(4, 1),
      priceFcfa: 20000,
      seatsTotal: 150,
      seatsSold: 118,
      image: px(5192291),
      description: "Quartet jazz camerounais, dîner tapas et vue sur l'estuaire. Billetterie payée en Mobile Money.",
    },
    {
      title: "Marché artisanal du grand Nord",
      kind: "hotel",
      partnerId: partnerId("Camp Bénoué Garoua"),
      city: "Garoua",
      venue: "Camp Bénoué",
      startsAt: day(7, 10),
      endsAt: day(7, 18),
      priceFcfa: 2000,
      seatsTotal: 300,
      seatsSold: 96,
      image: px(34015049),
      description: "Artisanat, tissage et cuisine du Nord. Navette depuis la gare Étoile du Nord toutes les deux heures.",
    },
    {
      title: "Brunch des voyageurs fréquents",
      kind: "restaurant",
      partnerId: partnerId("Ndolé Palace"),
      city: "Yaoundé",
      venue: "Ndolé Palace, Bastos",
      startsAt: day(2, 11),
      endsAt: day(2, 14),
      priceFcfa: 8000,
      seatsTotal: 50,
      seatsSold: 38,
      image: px(20067063),
      description: "Réservé aux membres AfriRewards : brunch, remise de points bonus et atelier sécurité routière.",
    },
    {
      title: "Formation sécurité des chauffeurs partenaires",
      kind: "agence",
      agencyId: agencyIds[2],
      city: "Yaoundé",
      venue: "Centre Aurore Premium",
      startsAt: day(15, 8),
      endsAt: day(15, 17),
      priceFcfa: 5000,
      seatsTotal: 30,
      seatsSold: 12,
      image: px(18889487),
      description: "Session certifiante : détection de fatigue, conduite en zone dangereuse, gestion d'incident et premiers secours.",
    },
  ]);
}

let seedingPromise: Promise<void> | null = null;

async function datasetIsComplete(): Promise<boolean> {
  const [agencyRow] = await db.select({ value: sql<number>`count(*)::int` }).from(agencies);
  const [partnerRow] = await db.select({ value: sql<number>`count(*)::int` }).from(partners);
  const [eventRow] = await db.select({ value: sql<number>`count(*)::int` }).from(events);
  const [tripRow] = await db.select({ value: sql<number>`count(*)::int` }).from(trips);
  const [branchRow] = await db.select({ value: sql<number>`count(*)::int` }).from(branches);
  return (
    (agencyRow?.value ?? 0) > 0 &&
    (partnerRow?.value ?? 0) > 0 &&
    (eventRow?.value ?? 0) > 0 &&
    (tripRow?.value ?? 0) > 0 &&
    (branchRow?.value ?? 0) > 0
  );
}

async function resetDataset() {
  await db.execute(sql`
    TRUNCATE TABLE users, agencies, vehicles, cities, trips, seats, bookings, tickets, payments,
      meal_orders, reviews, notifications, waitlist, safety_events, blacklist, sos_alerts,
      partners, events, subscriptions, orders, branches
    RESTART IDENTITY CASCADE
  `);
}

export function ensureSeeded(): Promise<void> {
  if (!seedingPromise) {
    seedingPromise = (async () => {
      const complete = await datasetIsComplete().catch(() => false);
      if (!complete) {
        await resetDataset().catch(() => undefined);
        await runSeed();
      }
    })().catch((error) => {
      seedingPromise = null;
      throw error;
    });
  }
  return seedingPromise;
}
