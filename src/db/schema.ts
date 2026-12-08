import {
  date,
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/*  Utilisateurs & agences                                             */
/* ------------------------------------------------------------------ */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 140 }).notNull(),
  email: varchar("email", { length: 180 }).notNull().unique(),
  phone: varchar("phone", { length: 40 }),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 16 }).notNull().default("traveler"),
  loyaltyPoints: integer("loyalty_points").notNull().default(0),
  tripsCount: integer("trips_count").notNull().default(0),
  frequentMember: boolean("frequent_member").notNull().default(false),
  seatPreference: varchar("seat_preference", { length: 20 }).default("fenetre"),
  favoriteAgency: varchar("favorite_agency", { length: 140 }),
  language: varchar("language", { length: 8 }).notNull().default("fr"),
  trustedContactName: varchar("trusted_contact_name", { length: 140 }),
  trustedContactPhone: varchar("trusted_contact_phone", { length: 40 }),
  selfieRef: varchar("selfie_ref", { length: 60 }),
  authProvider: varchar("auth_provider", { length: 16 }).notNull().default("password"),
  agencyId: integer("agency_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const agencies = pgTable("agencies", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  ownerId: integer("owner_id"),
  tagline: varchar("tagline", { length: 220 }),
  description: text("description"),
  city: varchar("city", { length: 90 }),
  country: varchar("country", { length: 90 }).notNull().default("Cameroun"),
  initials: varchar("initials", { length: 4 }).notNull().default("AV"),
  color: varchar("color", { length: 12 }).notNull().default("#FF6E00"),
  certified: boolean("certified").notNull().default(false),
  cautionFcfa: integer("caution_fcfa").notNull().default(0),
  rating: real("rating").notNull().default(4.4),
  reviewCount: integer("review_count").notNull().default(0),
  punctuality: integer("punctuality").notNull().default(80),
  safety: integer("safety").notNull().default(80),
  satisfaction: integer("satisfaction").notNull().default(80),
  speedAlerts: integer("speed_alerts").notNull().default(0),
  boostLevel: integer("boost_level").notNull().default(0),
  monthlyRank: integer("monthly_rank"),
  logoStyle: varchar("logo_style", { length: 24 }).notNull().default("monogram"),
  coverUrl: text("cover_url"),
  subscriptionPlan: varchar("subscription_plan", { length: 24 }).notNull().default("essentiel"),
  subscriptionStatus: varchar("subscription_status", { length: 20 }).notNull().default("aucun"),
  subscriptionRenewalAt: timestamp("subscription_renewal_at"),
  verificationStatus: varchar("verification_status", { length: 16 }).notNull().default("verifie"),
  licenseNumber: varchar("license_number", { length: 80 }),
  busRegistrations: text("bus_registrations"),
  documentsUrl: text("documents_url"),
  verificationNote: varchar("verification_note", { length: 240 }),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const agencyProfiles = pgTable("agency_profiles", {
  agencyId: integer("agency_id").primaryKey(),
  logoUrl: text("logo_url"),
  phone: varchar("phone", { length: 40 }),
  whatsapp: varchar("whatsapp", { length: 40 }),
  email: varchar("email", { length: 160 }),
  address: varchar("address", { length: 220 }),
  website: varchar("website", { length: 160 }),
  foundedYear: integer("founded_year"),
  services: jsonb("services")
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => []),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const vehicles = pgTable("vehicles", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  category: varchar("category", { length: 24 }).notNull().default("VIP"),
  plate: varchar("plate", { length: 24 }).notNull(),
  capacity: integer("capacity").notNull().default(45),
  columns: integer("columns").notNull().default(4),
  amenities: jsonb("amenities")
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => []),
  driverName: varchar("driver_name", { length: 140 }),
  driverPhone: varchar("driver_phone", { length: 40 }),
  driverRating: real("driver_rating").notNull().default(4.5),
  driverTrips: integer("driver_trips").notNull().default(0),
  driverSince: varchar("driver_since", { length: 40 }),
  driverPhoto: text("driver_photo"),
  fatigueAlerts: integer("fatigue_alerts").notNull().default(0),
});

export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 90 }).notNull().unique(),
  region: varchar("region", { length: 120 }),
  country: varchar("country", { length: 90 }).notNull().default("Cameroun"),
  image: text("image"),
  blurb: varchar("blurb", { length: 240 }),
  popularity: integer("popularity").notNull().default(1),
  mapX: real("map_x").notNull().default(50),
  mapY: real("map_y").notNull().default(50),
});

/* ------------------------------------------------------------------ */
/*  Trajets, sièges & zones                                            */
/* ------------------------------------------------------------------ */

export type TripStop = {
  name: string;
  kind: "pipi" | "nutrition" | "escale";
  etaMin: number;
  durationMin: number;
  amenities: string[];
  restaurant?: string;
};

export type TripTelemetry = {
  avgSpeed: number;
  hardBrakes: number;
  overspeed: number;
  deviations: number;
  hoursNoBreak: number;
};

/* Guichets : une agence est présente dans plusieurs villes et plusieurs zones */
export const branches = pgTable("branches", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  city: varchar("city", { length: 90 }).notNull(),
  zone: varchar("zone", { length: 120 }).notNull(),
  kind: varchar("kind", { length: 24 }).notNull().default("gare"),
  address: varchar("address", { length: 240 }),
  phone: varchar("phone", { length: 40 }),
  hours: varchar("hours", { length: 120 }).notNull().default("05:00 – 22:00"),
  lat: real("lat"),
  lng: real("lng"),
  isMain: boolean("is_main").notNull().default(false),
  counters: integer("counters").notNull().default(2),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const trips = pgTable("trips", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  vehicleId: integer("vehicle_id").notNull(),
  originCityId: integer("origin_city_id").notNull(),
  destCityId: integer("dest_city_id").notNull(),
  departAt: timestamp("depart_at").notNull(),
  arriveAt: timestamp("arrive_at").notNull(),
  distanceKm: integer("distance_km").notNull().default(240),
  priceFcfa: integer("price_fcfa").notNull(),
  insuranceFcfa: integer("insurance_fcfa").notNull().default(500),
  status: varchar("status", { length: 20 }).notNull().default("scheduled"),
  safetyScore: integer("safety_score").notNull().default(85),
  telemetry: jsonb("telemetry").$type<TripTelemetry>(),
  stops: jsonb("stops")
    .$type<TripStop[]>()
    .notNull()
    .$defaultFn(() => []),
  groupDiscountPct: integer("group_discount_pct").notNull().default(10),
  coTripAgencyId: integer("co_trip_agency_id"),
  coTripRevenueShare: integer("co_trip_revenue_share"),
  premiumWindowHours: integer("premium_window_hours").notNull().default(24),
  branchId: integer("branch_id"),
  arrivalBranchId: integer("arrival_branch_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const seats = pgTable("seats", {
  id: serial("id").primaryKey(),
  tripId: integer("trip_id").notNull(),
  label: varchar("label", { length: 8 }).notNull(),
  row: integer("row").notNull(),
  col: integer("col").notNull(),
  zone: varchar("zone", { length: 16 }).notNull().default("milieu"),
  premium: boolean("premium").notNull().default(false),
  side: varchar("side", { length: 12 }).notNull().default("fenetre"),
  status: varchar("status", { length: 12 }).notNull().default("free"),
  bookingId: integer("booking_id"),
});

/* ------------------------------------------------------------------ */
/*  Réservations, paiements, billets                                   */
/* ------------------------------------------------------------------ */

export const bookings = pgTable("bookings", {
  id: serial("id").primaryKey(),
  ref: varchar("ref", { length: 24 }).notNull().unique(),
  userId: integer("user_id").notNull(),
  tripId: integer("trip_id").notNull(),
  passengerName: varchar("passenger_name", { length: 140 }).notNull(),
  passengerPhone: varchar("passenger_phone", { length: 40 }),
  selfieRef: varchar("selfie_ref", { length: 60 }),
  seatLabels: jsonb("seat_labels")
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => []),
  seatsCount: integer("seats_count").notNull().default(1),
  totalFcfa: integer("total_fcfa").notNull().default(0),
  insuranceFcfa: integer("insurance_fcfa").notNull().default(0),
  tipFcfa: integer("tip_fcfa").notNull().default(0),
  mealFcfa: integer("meal_fcfa").notNull().default(0),
  commissionFcfa: integer("commission_fcfa").notNull().default(0),
  boardingBranchId: integer("boarding_branch_id"),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  paymentMethod: varchar("payment_method", { length: 20 }),
  roundTrip: boolean("round_trip").notNull().default(false),
  shareItinerary: boolean("share_itinerary").notNull().default(false),
  trustedContact: varchar("trusted_contact", { length: 180 }),
  groupBooking: boolean("group_booking").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const tickets = pgTable("tickets", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").notNull(),
  tripId: integer("trip_id").notNull(),
  seatLabel: varchar("seat_label", { length: 8 }).notNull(),
  passengerName: varchar("passenger_name", { length: 140 }).notNull(),
  code: varchar("code", { length: 40 }).notNull().unique(),
  status: varchar("status", { length: 16 }).notNull().default("valid"),
  priorityBoarding: boolean("priority_boarding").notNull().default(false),
  checkedInAt: timestamp("checked_in_at"),
  issuedAt: timestamp("issued_at").notNull().defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").notNull(),
  method: varchar("method", { length: 20 }).notNull(),
  amount: integer("amount").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("init"),
  transactionRef: varchar("transaction_ref", { length: 60 }).notNull().unique(),
  provider: varchar("provider", { length: 40 }).notNull().default("CinetPay"),
  phone: varchar("phone", { length: 40 }),
  smsReceipt: text("sms_receipt"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const mealOrders = pgTable("meal_orders", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").notNull(),
  stopName: varchar("stop_name", { length: 120 }).notNull(),
  restaurant: varchar("restaurant", { length: 140 }),
  meal: varchar("meal", { length: 140 }).notNull(),
  priceFcfa: integer("price_fcfa").notNull(),
  commissionFcfa: integer("commission_fcfa").notNull().default(0),
  status: varchar("status", { length: 20 }).notNull().default("commande"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/*  Confiance, sécurité, fidélité                                      */
/* ------------------------------------------------------------------ */

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  tripId: integer("trip_id"),
  userId: integer("user_id"),
  authorName: varchar("author_name", { length: 140 }).notNull(),
  rating: integer("rating").notNull().default(5),
  comment: text("comment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  body: text("body"),
  kind: varchar("kind", { length: 24 }).notNull().default("info"),
  channel: varchar("channel", { length: 24 }).notNull().default("push"),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const waitlist = pgTable("waitlist", {
  id: serial("id").primaryKey(),
  tripId: integer("trip_id").notNull(),
  userId: integer("user_id").notNull(),
  zone: varchar("zone", { length: 16 }).notNull().default("milieu"),
  position: integer("position").notNull().default(1),
  notified: boolean("notified").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const safetyEvents = pgTable("safety_events", {
  id: serial("id").primaryKey(),
  tripId: integer("trip_id"),
  agencyId: integer("agency_id").notNull(),
  vehiclePlate: varchar("vehicle_plate", { length: 24 }),
  type: varchar("type", { length: 32 }).notNull(),
  severity: varchar("severity", { length: 16 }).notNull().default("moyenne"),
  location: varchar("location", { length: 180 }),
  speedKmh: integer("speed_kmh"),
  resolved: boolean("resolved").notNull().default(false),
  at: timestamp("at").notNull().defaultNow(),
});

export const blacklist = pgTable("blacklist", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  passengerName: varchar("passenger_name", { length: 140 }).notNull(),
  passengerPhone: varchar("passenger_phone", { length: 40 }).notNull(),
  reason: varchar("reason", { length: 240 }).notNull(),
  shared: boolean("shared").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/*  Partenaires (hôtels, restaurants), événements & abonnements         */
/* ------------------------------------------------------------------ */

export type PartnerOffer = { name: string; priceFcfa: number; note?: string };

export const partners = pgTable("partners", {
  id: serial("id").primaryKey(),
  kind: varchar("kind", { length: 16 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  city: varchar("city", { length: 90 }).notNull(),
  address: varchar("address", { length: 220 }),
  image: text("image"),
  blurb: varchar("blurb", { length: 240 }),
  description: text("description"),
  rating: real("rating").notNull().default(4.4),
  reviewCount: integer("review_count").notNull().default(0),
  priceFromFcfa: integer("price_from_fcfa").notNull().default(0),
  amenities: jsonb("amenities")
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => []),
  commissionPct: integer("commission_pct").notNull().default(15),
  contactName: varchar("contact_name", { length: 140 }),
  contactPhone: varchar("contact_phone", { length: 40 }),
  ownerId: integer("owner_id"),
  agencyId: integer("agency_id"),
  capacity: integer("capacity").notNull().default(0),
  status: varchar("status", { length: 20 }).notNull().default("actif"),
  plan: varchar("plan", { length: 20 }).notNull().default("essentiel"),
  geoLat: real("geo_lat"),
  geoLng: real("geo_lng"),
  stopServed: varchar("stop_served", { length: 140 }),
  coverUrl: text("cover_url"),
  logoUrl: text("logo_url"),
  openingHours: varchar("opening_hours", { length: 120 }),
  gallery: jsonb("gallery")
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => []),
  offers: jsonb("offers")
    .$type<PartnerOffer[]>()
    .notNull()
    .$defaultFn(() => []),
  verificationNote: varchar("verification_note", { length: 240 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  kind: varchar("kind", { length: 24 }).notNull().default("culture"),
  partnerId: integer("partner_id"),
  agencyId: integer("agency_id"),
  city: varchar("city", { length: 90 }).notNull(),
  venue: varchar("venue", { length: 180 }),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at"),
  priceFcfa: integer("price_fcfa").notNull().default(0),
  seatsTotal: integer("seats_total").notNull().default(100),
  seatsSold: integer("seats_sold").notNull().default(0),
  image: text("image"),
  description: text("description"),
  published: boolean("published").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  ownerKind: varchar("owner_kind", { length: 16 }).notNull().default("agency"),
  ownerId: integer("owner_id").notNull(),
  ownerName: varchar("owner_name", { length: 160 }),
  plan: varchar("plan", { length: 24 }).notNull(),
  amount: integer("amount").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("active"),
  method: varchar("method", { length: 20 }).notNull().default("mtn"),
  transactionRef: varchar("transaction_ref", { length: 60 }).notNull().unique(),
  perks: jsonb("perks")
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => []),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  renewsAt: timestamp("renews_at"),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  ref: varchar("ref", { length: 24 }).notNull().unique(),
  userId: integer("user_id").notNull(),
  kind: varchar("kind", { length: 20 }).notNull(),
  partnerId: integer("partner_id"),
  eventId: integer("event_id"),
  label: varchar("label", { length: 240 }).notNull(),
  amount: integer("amount").notNull(),
  commissionFcfa: integer("commission_fcfa").notNull().default(0),
  quantity: integer("quantity").notNull().default(1),
  status: varchar("status", { length: 20 }).notNull().default("confirme"),
  method: varchar("method", { length: 20 }).notNull().default("mtn"),
  transactionRef: varchar("transaction_ref", { length: 60 }),
  meta: jsonb("meta").$type<Record<string, string | number>>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sosAlerts = pgTable("sos_alerts", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id"),
  userId: integer("user_id").notNull(),
  kind: varchar("kind", { length: 24 }).notNull().default("sos"),
  lat: real("lat"),
  lng: real("lng"),
  message: text("message"),
  recipients: jsonb("recipients")
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => []),
  status: varchar("status", { length: 20 }).notNull().default("envoye"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const agencyMessages = pgTable("agency_messages", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  userId: integer("user_id"),
  authorName: varchar("author_name", { length: 140 }).notNull(),
  city: varchar("city", { length: 90 }),
  channel: varchar("channel", { length: 40 }).notNull().default("reseau"),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Ventes en espèces au guichet : le siège est bloqué dans l'app pour éviter la double vente */
export const counterSales = pgTable("counter_sales", {
  id: serial("id").primaryKey(),
  tripId: integer("trip_id").notNull(),
  agencyId: integer("agency_id").notNull(),
  seatLabel: varchar("seat_label", { length: 8 }).notNull(),
  passengerName: varchar("passenger_name", { length: 140 }).notNull(),
  passengerPhone: varchar("passenger_phone", { length: 40 }),
  priceFcfa: integer("price_fcfa").notNull(),
  soldBy: integer("sold_by"),
  status: varchar("status", { length: 12 }).notNull().default("sold"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Quartiers de chaque ville : les agences les choisissent (ou en ajoutent) pour placer leurs guichets.
   lat/lng sont prévus pour la future connexion à Google Maps. */
export const neighborhoods = pgTable("neighborhoods", {
  id: serial("id").primaryKey(),
  city: varchar("city", { length: 90 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  lat: real("lat"),
  lng: real("lng"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Virements effectués par AfriVoyage vers les agences (ventes en ligne moins commission) */
export const payouts = pgTable("payouts", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  amountFcfa: integer("amount_fcfa").notNull(),
  reference: varchar("reference", { length: 80 }).notNull(),
  method: varchar("method", { length: 30 }).notNull().default("mobile_money"),
  note: varchar("note", { length: 240 }),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Favoris du voyageur : établissements (kind "partner", ref = slug) et agences (kind "agency") */
export const favorites = pgTable("favorites", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  kind: varchar("kind", { length: 16 }).notNull(),
  ref: varchar("ref", { length: 160 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Messagerie : un fil par voyageur et par établissement (hôtel, restaurant) ou agence */
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  partnerId: integer("partner_id"),
  agencyId: integer("agency_id"),
  lastMessageAt: timestamp("last_message_at").notNull().defaultNow(),
  lastPreview: varchar("last_preview", { length: 140 }).notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull(),
  senderId: integer("sender_id").notNull(),
  body: varchar("body", { length: 1000 }).notNull(),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Catalogue d'offres : appartements, activités, circuits, transports hors bus interurbain */
export const offers = pgTable("offers", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").notNull(),
  type: varchar("type", { length: 16 }).notNull(),
  title: varchar("title", { length: 140 }).notNull(),
  description: text("description"),
  city: varchar("city", { length: 90 }).notNull(),
  priceFcfa: integer("price_fcfa").notNull(),
  unit: varchar("unit", { length: 16 }).notNull().default("personne"),
  duration: varchar("duration", { length: 60 }),
  capacity: integer("capacity"),
  included: text("included"),
  excluded: text("excluded"),
  cover: text("cover"),
  status: varchar("status", { length: 12 }).notNull().default("actif"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Points de fidélité : une ligne par gain, jamais modifiée (règles appliquées côté serveur) */
export const loyaltyEvents = pgTable("loyalty_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  points: integer("points").notNull(),
  reason: varchar("reason", { length: 40 }).notNull(),
  ref: varchar("ref", { length: 60 }).notNull(),
  note: varchar("note", { length: 160 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Journal des opérations d'administration */
export const adminLog = pgTable("admin_log", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id").notNull(),
  action: varchar("action", { length: 40 }).notNull(),
  target: varchar("target", { length: 80 }),
  detail: varchar("detail", { length: 240 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Abonnements aux notifications push du navigateur (gratuit, remplace les SMS pour les messages courants) */
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* Jours où un établissement n'accepte pas de demande (complet, fermé, travaux…) */
export const blockedDates = pgTable("blocked_dates", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").notNull(),
  fromDay: date("from_day", { mode: "string" }).notNull(),
  toDay: date("to_day", { mode: "string" }).notNull(),
  reason: varchar("reason", { length: 120 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
