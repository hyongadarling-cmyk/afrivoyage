import { and, asc, desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { releaseExpiredHolds } from "@/lib/booking";
import {
  agencies,
  blacklist,
  bookings,
  branches,
  cities,
  notifications,
  payments,
  reviews,
  safetyEvents,
  seats,
  sosAlerts,
  tickets,
  trips,
  users,
  vehicles,
} from "@/db/schema";

export type ZoneAvailability = Record<string, { free: number; total: number; closed: boolean }>;

export type TripResult = {
  id: number;
  departAt: Date;
  arriveAt: Date;
  distanceKm: number;
  priceFcfa: number;
  insuranceFcfa: number;
  safetyScore: number;
  telemetry: { avgSpeed: number; hardBrakes: number; overspeed: number; deviations: number; hoursNoBreak: number } | null;
  stops: Array<{
    name: string;
    kind: string;
    etaMin: number;
    durationMin: number;
    amenities: string[];
  }>;
  groupDiscountPct: number;
  coTripAgencyId: number | null;
  coTripAgencyName: string | null;
  coTripRevenueShare: number | null;
  agency: {
    id: number;
    name: string;
    slug: string;
    initials: string;
    color: string;
    certified: boolean;
    rating: number;
    reviewCount: number;
    boostLevel: number;
    punctuality: number;
    safety: number;
    satisfaction: number;
    tagline: string | null;
    city: string | null;
    cautionFcfa: number;
    speedAlerts: number;
    monthlyRank: number | null;
  };
  vehicle: {
    id: number;
    label: string;
    category: string;
    plate: string;
    capacity: number;
    columns: number;
    amenities: string[];
    driverName: string | null;
    driverRating: number;
    driverTrips: number;
    driverSince: string | null;
    driverPhoto: string | null;
    fatigueAlerts: number;
  };
  origin: string;
  originRegion: string | null;
  destination: string;
  destinationRegion: string | null;
  seatsFree: number;
  seatsTotal: number;
  zones: ZoneAvailability;
  branchId: number | null;
  arrivalBranchId: number | null;
  departure: BranchInfo | null;
  arrival: BranchInfo | null;
};

export type BranchInfo = {
  id: number;
  name: string;
  city: string;
  zone: string;
  kind: string;
  address: string | null;
  phone: string | null;
  hours: string;
  lat: number | null;
  lng: number | null;
  isMain: boolean;
  counters: number;
};

function buildTypedQuery() {
  return db
    .select({
      id: trips.id,
      departAt: trips.departAt,
      arriveAt: trips.arriveAt,
      distanceKm: trips.distanceKm,
      priceFcfa: trips.priceFcfa,
      insuranceFcfa: trips.insuranceFcfa,
      safetyScore: trips.safetyScore,
      telemetry: trips.telemetry,
      stops: trips.stops,
      groupDiscountPct: trips.groupDiscountPct,
      coTripAgencyId: trips.coTripAgencyId,
      coTripRevenueShare: trips.coTripRevenueShare,
      agencyId: agencies.id,
      agencyName: agencies.name,
      agencySlug: agencies.slug,
      agencyInitials: agencies.initials,
      agencyColor: agencies.color,
      agencyCertified: agencies.certified,
      agencyRating: agencies.rating,
      agencyReviewCount: agencies.reviewCount,
      agencyBoost: agencies.boostLevel,
      agencyPunctuality: agencies.punctuality,
      agencySafety: agencies.safety,
      agencySatisfaction: agencies.satisfaction,
      agencyTagline: agencies.tagline,
      agencyCity: agencies.city,
      agencyCaution: agencies.cautionFcfa,
      agencySpeedAlerts: agencies.speedAlerts,
      agencyRank: agencies.monthlyRank,
      vehicleId: vehicles.id,
      vehicleLabel: vehicles.label,
      vehicleCategory: vehicles.category,
      vehiclePlate: vehicles.plate,
      vehicleCapacity: vehicles.capacity,
      vehicleColumns: vehicles.columns,
      vehicleAmenities: vehicles.amenities,
      driverName: vehicles.driverName,
      driverRating: vehicles.driverRating,
      driverTrips: vehicles.driverTrips,
      driverSince: vehicles.driverSince,
      driverPhoto: vehicles.driverPhoto,
      fatigueAlerts: vehicles.fatigueAlerts,
      origin: cities.name,
      originRegion: cities.region,
      destination: sql<string>`dest_city.name`,
      destinationRegion: sql<string | null>`dest_city.region`,
      branchId: trips.branchId,
      arrivalBranchId: trips.arrivalBranchId,
    })
    .from(trips)
    .innerJoin(agencies, eq(trips.agencyId, agencies.id))
    .innerJoin(vehicles, eq(trips.vehicleId, vehicles.id))
    .innerJoin(cities, eq(trips.originCityId, cities.id))
    .innerJoin(sql`cities as dest_city`, eq(trips.destCityId, sql`dest_city.id`));
}

type RawTrip = Awaited<ReturnType<typeof buildTypedQuery>>[number];

async function zoneAvailability(tripIds: number[]): Promise<Map<number, ZoneAvailability>> {
  const map = new Map<number, ZoneAvailability>();
  if (tripIds.length === 0) return map;
  const rows = await db
    .select({
      tripId: seats.tripId,
      zone: seats.zone,
      status: seats.status,
      count: sql<number>`count(*)::int`,
    })
    .from(seats)
    .where(inArray(seats.tripId, tripIds))
    .groupBy(seats.tripId, seats.zone, seats.status);

  for (const row of rows) {
    const entry = map.get(row.tripId) ?? {
      avant: { free: 0, total: 0, closed: false },
      milieu: { free: 0, total: 0, closed: false },
      arriere: { free: 0, total: 0, closed: false },
    };
    const zone = entry[row.zone] ?? { free: 0, total: 0, closed: false };
    zone.total += row.count;
    if (row.status === "free") zone.free += row.count;
    entry[row.zone] = zone;
    map.set(row.tripId, entry);
  }
  for (const [, entry] of map) {
    for (const key of Object.keys(entry)) {
      entry[key].closed = entry[key].free === 0;
    }
  }
  return map;
}

function shape(raw: RawTrip, zones: ZoneAvailability): TripResult {
  const seatsFree = Object.values(zones).reduce((sum, z) => sum + z.free, 0);
  const seatsTotal = Object.values(zones).reduce((sum, z) => sum + z.total, 0);
  return {
    id: raw.id,
    departAt: raw.departAt,
    arriveAt: raw.arriveAt,
    distanceKm: raw.distanceKm,
    priceFcfa: raw.priceFcfa,
    insuranceFcfa: raw.insuranceFcfa,
    safetyScore: raw.safetyScore,
    telemetry: raw.telemetry,
    stops: raw.stops as TripResult["stops"],
    groupDiscountPct: raw.groupDiscountPct,
    coTripAgencyId: raw.coTripAgencyId,
    coTripAgencyName: null,
    coTripRevenueShare: raw.coTripRevenueShare,
    agency: {
      id: raw.agencyId,
      name: raw.agencyName,
      slug: raw.agencySlug,
      initials: raw.agencyInitials,
      color: raw.agencyColor,
      certified: raw.agencyCertified,
      rating: raw.agencyRating,
      reviewCount: raw.agencyReviewCount,
      boostLevel: raw.agencyBoost,
      punctuality: raw.agencyPunctuality,
      safety: raw.agencySafety,
      satisfaction: raw.agencySatisfaction,
      tagline: raw.agencyTagline,
      city: raw.agencyCity,
      cautionFcfa: raw.agencyCaution,
      speedAlerts: raw.agencySpeedAlerts,
      monthlyRank: raw.agencyRank,
    },
    vehicle: {
      id: raw.vehicleId,
      label: raw.vehicleLabel,
      category: raw.vehicleCategory,
      plate: raw.vehiclePlate,
      capacity: raw.vehicleCapacity,
      columns: raw.vehicleColumns,
      amenities: raw.vehicleAmenities,
      driverName: raw.driverName,
      driverRating: raw.driverRating,
      driverTrips: raw.driverTrips,
      driverSince: raw.driverSince,
      driverPhoto: raw.driverPhoto,
      fatigueAlerts: raw.fatigueAlerts,
    },
    origin: raw.origin,
    originRegion: raw.originRegion,
    destination: raw.destination,
    destinationRegion: raw.destinationRegion,
    seatsFree,
    seatsTotal,
    zones,
    branchId: raw.branchId,
    arrivalBranchId: raw.arrivalBranchId,
    departure: null,
    arrival: null,
  };
}

export async function hydrateBranches(results: TripResult[]): Promise<void> {
  const ids = Array.from(
    new Set(results.flatMap((result) => [result.branchId, result.arrivalBranchId].filter((id): id is number => Boolean(id)))),
  );
  if (!ids.length) return;
  const rows = await db.select().from(branches).where(inArray(branches.id, ids));
  const map = new Map<number, BranchInfo>(
    rows.map((row) => [
      row.id,
      {
        id: row.id,
        name: row.name,
        city: row.city,
        zone: row.zone,
        kind: row.kind,
        address: row.address,
        phone: row.phone,
        hours: row.hours,
        lat: row.lat,
        lng: row.lng,
        isMain: row.isMain,
        counters: row.counters,
      },
    ]),
  );
  results.forEach((result) => {
    if (result.branchId) result.departure = map.get(result.branchId) ?? null;
    if (result.arrivalBranchId) result.arrival = map.get(result.arrivalBranchId) ?? null;
  });
}

export async function agencyCoverage() {
  await ensureSeeded();
  const rows = await db.select().from(branches).orderBy(branches.agencyId, branches.city, branches.zone);
  const byAgency = new Map<number, typeof rows>();
  rows.forEach((row) => {
    const list = byAgency.get(row.agencyId) ?? [];
    list.push(row);
    byAgency.set(row.agencyId, list);
  });
  return byAgency;
}

export async function listCities() {
  await ensureSeeded();
  return db.select().from(cities).orderBy(desc(cities.popularity), asc(cities.name));
}

export type SearchInput = {
  from?: string;
  to?: string;
  zone?: string;
  date?: string;
  passengers?: number;
  sort?: "prix" | "horaire" | "securite" | "duree";
  amenities?: string[];
  minSafety?: number;
  certifiedOnly?: boolean;
  agency?: string;
};

export async function searchTrips(input: SearchInput): Promise<TripResult[]> {
  await ensureSeeded();
  const conditions = [eq(trips.status, "scheduled"), eq(agencies.verificationStatus, "verifie"), sql`${agencies.subscriptionStatus} <> 'suspendu'`];
  const now = new Date();
  conditions.push(gte(trips.departAt, now));

  const allCities = await db.select({ id: cities.id, name: cities.name }).from(cities);
  const norm = (value: string) =>
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  if (input.from) {
    const target = norm(input.from);
    const ids = allCities.filter((c) => norm(c.name).includes(target) || target.includes(norm(c.name))).map((c) => c.id);
    conditions.push(ids.length ? inArray(trips.originCityId, ids) : sql`false`);
  }
  if (input.to) {
    const target = norm(input.to);
    const ids = allCities.filter((c) => norm(c.name).includes(target) || target.includes(norm(c.name))).map((c) => c.id);
    conditions.push(ids.length ? inArray(trips.destCityId, ids) : sql`false`);
  }
  if (input.date) {
    const day = new Date(`${input.date}T00:00:00`);
    if (!Number.isNaN(day.getTime())) {
      const end = new Date(day);
      end.setDate(day.getDate() + 1);
      conditions.push(gte(trips.departAt, day), lte(trips.departAt, end));
    }
  }
  if (input.minSafety) conditions.push(gte(trips.safetyScore, input.minSafety));
  if (input.certifiedOnly) conditions.push(eq(agencies.certified, true));
  if (input.agency) conditions.push(eq(agencies.slug, input.agency));

  const rows = await buildTypedQuery().where(and(...conditions)).orderBy(asc(trips.departAt));

  const zones = await zoneAvailability(rows.map((r) => r.id));
  let results = rows
    .map((row) => shape(row, zones.get(row.id) ?? { avant: { free: 0, total: 0, closed: true }, milieu: { free: 0, total: 0, closed: true }, arriere: { free: 0, total: 0, closed: true } }))
    .filter((r) => !input.passengers || r.seatsFree >= input.passengers);

  await hydrateBranches(results);

  if (input.zone) {
    const zoneTarget = norm(input.zone);
    results = results.filter((result) => {
      const branch = result.departure;
      if (!branch) return false;
      return (
        norm(branch.zone).includes(zoneTarget) ||
        norm(branch.city).includes(zoneTarget) ||
        norm(branch.name).includes(zoneTarget)
      );
    });
  }

  if (input.amenities?.length) {
    results = results.filter((r) => input.amenities!.every((a) => r.vehicle.amenities.includes(a)));
  }

  const sort = input.sort ?? "horaire";
  results.sort((a, b) => {
    if (b.agency.boostLevel !== a.agency.boostLevel && sort === "horaire") {
      return b.agency.boostLevel - a.agency.boostLevel;
    }
    switch (sort) {
      case "prix":
        return a.priceFcfa - b.priceFcfa;
      case "securite":
        return b.safetyScore - a.safetyScore;
      case "duree":
        return a.arriveAt.getTime() - a.departAt.getTime() - (b.arriveAt.getTime() - b.departAt.getTime());
      default:
        return a.departAt.getTime() - b.departAt.getTime();
    }
  });
  return results;
}

export async function getTrip(id: number): Promise<TripResult | null> {
  await ensureSeeded();
  const rows = await buildTypedQuery().where(eq(trips.id, id)).limit(1);
  const raw = rows[0];
  if (!raw) return null;
  const zones = await zoneAvailability([raw.id]);
  const result = shape(raw, zones.get(raw.id) ?? {});
  await hydrateBranches([result]);
  if (result.coTripAgencyId) {
    const [partner] = await db
      .select({ name: agencies.name })
      .from(agencies)
      .where(eq(agencies.id, result.coTripAgencyId))
      .limit(1);
    result.coTripAgencyName = partner?.name ?? null;
  }
  return result;
}

export async function getTripSeats(tripId: number) {
  await ensureSeeded();
  await releaseExpiredHolds();
  return db.select().from(seats).where(eq(seats.tripId, tripId)).orderBy(asc(seats.row), asc(seats.col));
}

export async function popularCorridors() {
  await ensureSeeded();
  const rows = await db
    .select({
      origin: cities.name,
      destination: sql<string>`dest_city.name`,
      price: sql<number>`min(${trips.priceFcfa})::int`,
      departures: sql<number>`count(*)::int`,
      safety: sql<number>`round(avg(${trips.safetyScore}))::int`,
    })
    .from(trips)
    .innerJoin(cities, eq(trips.originCityId, cities.id))
    .innerJoin(sql`cities as dest_city`, eq(trips.destCityId, sql`dest_city.id`))
    .where(gte(trips.departAt, new Date()))
    .groupBy(sql`cities.name`, sql`dest_city.name`)
    .orderBy(desc(sql`count(*)`))
    .limit(6);
  return rows;
}

export async function agencyRanking() {
  await ensureSeeded();
  return db
    .select()
    .from(agencies)
    .orderBy(asc(agencies.monthlyRank), desc(agencies.safety));
}

export async function agencyReviews(agencyId: number, limit = 6) {
  await ensureSeeded();
  return db
    .select()
    .from(reviews)
    .where(eq(reviews.agencyId, agencyId))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);
}

export async function userBookings(userId: number) {
  await ensureSeeded();
  const rows = await db
    .select({
      booking: bookings,
      tripId: trips.id,
      departAt: trips.departAt,
      arriveAt: trips.arriveAt,
      origin: cities.name,
      destination: sql<string>`dest_city.name`,
      agencyName: agencies.name,
      agencyInitials: agencies.initials,
      agencyColor: agencies.color,
      vehicleLabel: vehicles.label,
      plate: vehicles.plate,
    })
    .from(bookings)
    .innerJoin(trips, eq(bookings.tripId, trips.id))
    .innerJoin(cities, eq(trips.originCityId, cities.id))
    .innerJoin(sql`cities as dest_city`, eq(trips.destCityId, sql`dest_city.id`))
    .innerJoin(agencies, eq(trips.agencyId, agencies.id))
    .innerJoin(vehicles, eq(trips.vehicleId, vehicles.id))
    .where(eq(bookings.userId, userId))
    .orderBy(desc(bookings.createdAt));

  const bookingIds = rows.map((r) => r.booking.id);
  const ticketRows = bookingIds.length
    ? await db.select().from(tickets).where(inArray(tickets.bookingId, bookingIds))
    : [];
  return rows.map((row) => ({
    ...row,
    tickets: ticketRows.filter((t) => t.bookingId === row.booking.id),
  }));
}

export async function userNotifications(userId: number) {
  await ensureSeeded();
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(30);
}

export async function ticketByCode(code: string) {
  await ensureSeeded();
  const rows = await db
    .select({
      ticket: tickets,
      booking: bookings,
      trip: trips,
      agency: agencies,
      vehicle: vehicles,
      origin: cities.name,
      destination: sql<string>`dest_city.name`,
    })
    .from(tickets)
    .innerJoin(bookings, eq(tickets.bookingId, bookings.id))
    .innerJoin(trips, eq(tickets.tripId, trips.id))
    .innerJoin(agencies, eq(trips.agencyId, agencies.id))
    .innerJoin(vehicles, eq(trips.vehicleId, vehicles.id))
    .innerJoin(cities, eq(trips.originCityId, cities.id))
    .innerJoin(sql`cities as dest_city`, eq(trips.destCityId, sql`dest_city.id`))
    .where(or(eq(tickets.code, code), eq(bookings.ref, code)))
    .limit(1);
  return rows[0] ?? null;
}

export async function agencyConsole(agencyId: number) {
  await ensureSeeded();
  const agencyRows = await db.select().from(agencies).where(eq(agencies.id, agencyId)).limit(1);
  const agency = agencyRows[0];
  if (!agency) return null;

  const fleet = await db.select().from(vehicles).where(eq(vehicles.agencyId, agencyId));
  const agencyTrips = await db
    .select({
      trip: trips,
      origin: cities.name,
      destination: sql<string>`dest_city.name`,
      vehicleLabel: vehicles.label,
      plate: vehicles.plate,
      driver: vehicles.driverName,
    })
    .from(trips)
    .innerJoin(cities, eq(trips.originCityId, cities.id))
    .innerJoin(sql`cities as dest_city`, eq(trips.destCityId, sql`dest_city.id`))
    .innerJoin(vehicles, eq(trips.vehicleId, vehicles.id))
    .where(eq(trips.agencyId, agencyId))
    .orderBy(desc(trips.departAt))
    .limit(40);

  const tripIds = agencyTrips.map((t) => t.trip.id);
  const zones = await zoneAvailability(tripIds);

  const reservationRows = tripIds.length
    ? await db
        .select({
          booking: bookings,
          tripId: trips.id,
          departAt: trips.departAt,
          origin: cities.name,
          destination: sql<string>`dest_city.name`,
          userName: users.name,
        })
        .from(bookings)
        .innerJoin(trips, eq(bookings.tripId, trips.id))
        .innerJoin(cities, eq(trips.originCityId, cities.id))
        .innerJoin(sql`cities as dest_city`, eq(trips.destCityId, sql`dest_city.id`))
        .innerJoin(users, eq(bookings.userId, users.id))
        .where(inArray(bookings.tripId, tripIds))
        .orderBy(desc(bookings.createdAt))
    : [];

  const paymentRows = reservationRows.length
    ? await db.select().from(payments).where(inArray(payments.bookingId, reservationRows.map((r) => r.booking.id)))
    : [];

  const alerts = await db
    .select()
    .from(safetyEvents)
    .where(eq(safetyEvents.agencyId, agencyId))
    .orderBy(desc(safetyEvents.at))
    .limit(20);

  const branchRows = await db
    .select()
    .from(branches)
    .where(eq(branches.agencyId, agencyId))
    .orderBy(branches.city, branches.zone);
  const blacklistRows = await db.select().from(blacklist).orderBy(desc(blacklist.createdAt)).limit(20);
  const reviewRows = await agencyReviews(agencyId, 8);
  const sosRows = await db
    .select()
    .from(sosAlerts)
    .orderBy(desc(sosAlerts.createdAt))
    .limit(10);

  const soldTickets = reservationRows.reduce((sum, r) => sum + r.booking.seatsCount, 0);
  const revenue = reservationRows
    .filter((r) => r.booking.status === "confirmed" || r.booking.status === "completed")
    .reduce((sum, r) => sum + r.booking.totalFcfa - r.booking.commissionFcfa, 0);
  const commission = reservationRows.reduce((sum, r) => sum + r.booking.commissionFcfa, 0);
  const monthStart = (offset: number) => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() - offset); return d; };
  const monthly = [5, 4, 3, 2, 1, 0].map((offset) => {
    const from = monthStart(offset).getTime();
    const to = monthStart(offset - 1).getTime();
    const net = reservationRows
      .filter((r) => (r.booking.status === "confirmed" || r.booking.status === "completed") && r.booking.createdAt.getTime() >= from && r.booking.createdAt.getTime() < to)
      .reduce((sum, r) => sum + r.booking.totalFcfa - r.booking.commissionFcfa, 0);
    return { month: new Date(from).toISOString(), net };
  });
  const capacity = agencyTrips.reduce((sum, t) => sum + (zones.get(t.trip.id) ? Object.values(zones.get(t.trip.id)!).reduce((z, v) => z + v.total, 0) : 0), 0);

  return {
    agency,
    fleet,
    trips: agencyTrips.map((t) => ({ ...t, zones: zones.get(t.trip.id) ?? {} })),
    reservations: reservationRows.map((r) => ({
      ...r,
      payment: paymentRows.find((p) => p.bookingId === r.booking.id) ?? null,
    })),
    alerts,
    branches: branchRows,
    blacklist: blacklistRows,
    reviews: reviewRows,
    sos: sosRows,
    stats: {
      soldTickets,
      revenue,
      commission,
      capacity,
      fillRate: capacity ? Math.round((soldTickets / capacity) * 100) : 0,
      confirmed: reservationRows.filter((r) => r.booking.status === "confirmed").length,
      pending: reservationRows.filter((r) => r.booking.status === "pending").length,
      cancelled: reservationRows.filter((r) => r.booking.status === "cancelled").length,
      checkins: reservationRows.length,
      departures: agencyTrips.length,
      monthly,
    },
  };
}

export type AgencyConsole = NonNullable<Awaited<ReturnType<typeof agencyConsole>>>;

export async function policeManifest(plate: string) {
  await ensureSeeded();
  const vehicleRows = await db
    .select({ vehicle: vehicles, agency: agencies })
    .from(vehicles)
    .innerJoin(agencies, eq(vehicles.agencyId, agencies.id))
    .where(sql`lower(${vehicles.plate}) = lower(${plate.trim()})`)
    .limit(1);
  const found = vehicleRows[0];
  if (!found) return null;
  const activeTrips = await db
    .select({
      trip: trips,
      origin: cities.name,
      destination: sql<string>`dest_city.name`,
    })
    .from(trips)
    .innerJoin(cities, eq(trips.originCityId, cities.id))
    .innerJoin(sql`cities as dest_city`, eq(trips.destCityId, sql`dest_city.id`))
    .where(and(eq(trips.vehicleId, found.vehicle.id), eq(trips.status, "scheduled"), gte(trips.departAt, new Date())))
    .orderBy(asc(trips.departAt))
    .limit(3);
  const manifests = [];
  for (const t of activeTrips) {
    const pax = await db
      .select({ name: bookings.passengerName, seats: bookings.seatLabels, phone: bookings.passengerPhone })
      .from(bookings)
      .where(and(eq(bookings.tripId, t.trip.id), eq(bookings.status, "confirmed")));
    manifests.push({ ...t, pax });
  }
  const alerts = await db
    .select()
    .from(safetyEvents)
    .where(eq(safetyEvents.agencyId, found.agency.id))
    .orderBy(desc(safetyEvents.at))
    .limit(6);
  return { vehicle: found.vehicle, agency: found.agency, manifests, alerts };
}

export async function platformStats() {
  await ensureSeeded();
  const [bookingCount] = await db.select({ value: sql<number>`count(*)::int` }).from(bookings);
  const [ticketCount] = await db.select({ value: sql<number>`count(*)::int` }).from(tickets);
  const [tripCount] = await db.select({ value: sql<number>`count(*)::int` }).from(trips);
  const [agencyCount] = await db.select({ value: sql<number>`count(*)::int` }).from(agencies);
  const [avgSafety] = await db.select({ value: sql<number>`round(avg(${trips.safetyScore}))::int` }).from(trips);
  const [revenue] = await db.select({ value: sql<number>`coalesce(sum(${payments.amount}),0)::int` }).from(payments).where(eq(payments.status, "success"));
  const [alerts] = await db.select({ value: sql<number>`count(*)::int` }).from(safetyEvents);
  return {
    bookings: bookingCount.value,
    tickets: ticketCount.value,
    trips: tripCount.value,
    agencies: agencyCount.value,
    avgSafety: avgSafety.value ?? 0,
    volume: revenue.value ?? 0,
    alerts: alerts.value ?? 0,
  };
}
