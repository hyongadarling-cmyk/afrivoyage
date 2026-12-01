CREATE TABLE "agencies" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(160) NOT NULL,
	"slug" varchar(160) NOT NULL,
	"owner_id" integer,
	"tagline" varchar(220),
	"description" text,
	"city" varchar(90),
	"country" varchar(90) DEFAULT 'Cameroun' NOT NULL,
	"initials" varchar(4) DEFAULT 'AV' NOT NULL,
	"color" varchar(12) DEFAULT '#FF6E00' NOT NULL,
	"certified" boolean DEFAULT false NOT NULL,
	"caution_fcfa" integer DEFAULT 0 NOT NULL,
	"rating" real DEFAULT 4.4 NOT NULL,
	"review_count" integer DEFAULT 0 NOT NULL,
	"punctuality" integer DEFAULT 80 NOT NULL,
	"safety" integer DEFAULT 80 NOT NULL,
	"satisfaction" integer DEFAULT 80 NOT NULL,
	"speed_alerts" integer DEFAULT 0 NOT NULL,
	"boost_level" integer DEFAULT 0 NOT NULL,
	"monthly_rank" integer,
	"logo_style" varchar(24) DEFAULT 'monogram' NOT NULL,
	"cover_url" text,
	"subscription_plan" varchar(24) DEFAULT 'essentiel' NOT NULL,
	"subscription_status" varchar(20) DEFAULT 'aucun' NOT NULL,
	"subscription_renewal_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agencies_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "blacklist" (
	"id" serial PRIMARY KEY NOT NULL,
	"agency_id" integer NOT NULL,
	"passenger_name" varchar(140) NOT NULL,
	"passenger_phone" varchar(40) NOT NULL,
	"reason" varchar(240) NOT NULL,
	"shared" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" serial PRIMARY KEY NOT NULL,
	"ref" varchar(24) NOT NULL,
	"user_id" integer NOT NULL,
	"trip_id" integer NOT NULL,
	"passenger_name" varchar(140) NOT NULL,
	"passenger_phone" varchar(40),
	"selfie_ref" varchar(60),
	"seat_labels" jsonb NOT NULL,
	"seats_count" integer DEFAULT 1 NOT NULL,
	"total_fcfa" integer DEFAULT 0 NOT NULL,
	"insurance_fcfa" integer DEFAULT 0 NOT NULL,
	"tip_fcfa" integer DEFAULT 0 NOT NULL,
	"meal_fcfa" integer DEFAULT 0 NOT NULL,
	"commission_fcfa" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"payment_method" varchar(20),
	"round_trip" boolean DEFAULT false NOT NULL,
	"share_itinerary" boolean DEFAULT false NOT NULL,
	"trusted_contact" varchar(180),
	"group_booking" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_ref_unique" UNIQUE("ref")
);
--> statement-breakpoint
CREATE TABLE "branches" (
	"id" serial PRIMARY KEY NOT NULL,
	"agency_id" integer NOT NULL,
	"name" varchar(180) NOT NULL,
	"city" varchar(90) NOT NULL,
	"zone" varchar(120) NOT NULL,
	"kind" varchar(24) DEFAULT 'gare' NOT NULL,
	"address" varchar(240),
	"phone" varchar(40),
	"hours" varchar(120) DEFAULT '05:00 – 22:00' NOT NULL,
	"lat" real,
	"lng" real,
	"is_main" boolean DEFAULT false NOT NULL,
	"counters" integer DEFAULT 2 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(90) NOT NULL,
	"region" varchar(120),
	"country" varchar(90) DEFAULT 'Cameroun' NOT NULL,
	"image" text,
	"blurb" varchar(240),
	"popularity" integer DEFAULT 1 NOT NULL,
	"map_x" real DEFAULT 50 NOT NULL,
	"map_y" real DEFAULT 50 NOT NULL,
	CONSTRAINT "cities_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(200) NOT NULL,
	"kind" varchar(24) DEFAULT 'culture' NOT NULL,
	"partner_id" integer,
	"agency_id" integer,
	"city" varchar(90) NOT NULL,
	"venue" varchar(180),
	"starts_at" timestamp NOT NULL,
	"ends_at" timestamp,
	"price_fcfa" integer DEFAULT 0 NOT NULL,
	"seats_total" integer DEFAULT 100 NOT NULL,
	"seats_sold" integer DEFAULT 0 NOT NULL,
	"image" text,
	"description" text,
	"published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meal_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"booking_id" integer NOT NULL,
	"stop_name" varchar(120) NOT NULL,
	"restaurant" varchar(140),
	"meal" varchar(140) NOT NULL,
	"price_fcfa" integer NOT NULL,
	"commission_fcfa" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'commande' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"title" varchar(180) NOT NULL,
	"body" text,
	"kind" varchar(24) DEFAULT 'info' NOT NULL,
	"channel" varchar(24) DEFAULT 'push' NOT NULL,
	"read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"ref" varchar(24) NOT NULL,
	"user_id" integer NOT NULL,
	"kind" varchar(20) NOT NULL,
	"partner_id" integer,
	"event_id" integer,
	"label" varchar(240) NOT NULL,
	"amount" integer NOT NULL,
	"commission_fcfa" integer DEFAULT 0 NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"status" varchar(20) DEFAULT 'confirme' NOT NULL,
	"method" varchar(20) DEFAULT 'mtn' NOT NULL,
	"transaction_ref" varchar(60),
	"meta" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "orders_ref_unique" UNIQUE("ref")
);
--> statement-breakpoint
CREATE TABLE "partners" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" varchar(16) NOT NULL,
	"name" varchar(160) NOT NULL,
	"slug" varchar(160) NOT NULL,
	"city" varchar(90) NOT NULL,
	"address" varchar(220),
	"image" text,
	"blurb" varchar(240),
	"description" text,
	"rating" real DEFAULT 4.4 NOT NULL,
	"review_count" integer DEFAULT 0 NOT NULL,
	"price_from_fcfa" integer DEFAULT 0 NOT NULL,
	"amenities" jsonb NOT NULL,
	"commission_pct" integer DEFAULT 15 NOT NULL,
	"contact_name" varchar(140),
	"contact_phone" varchar(40),
	"owner_id" integer,
	"agency_id" integer,
	"capacity" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'actif' NOT NULL,
	"plan" varchar(20) DEFAULT 'essentiel' NOT NULL,
	"geo_lat" real,
	"geo_lng" real,
	"stop_served" varchar(140),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partners_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"booking_id" integer NOT NULL,
	"method" varchar(20) NOT NULL,
	"amount" integer NOT NULL,
	"status" varchar(16) DEFAULT 'init' NOT NULL,
	"transaction_ref" varchar(60) NOT NULL,
	"provider" varchar(40) DEFAULT 'CinetPay' NOT NULL,
	"phone" varchar(40),
	"sms_receipt" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payments_transaction_ref_unique" UNIQUE("transaction_ref")
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"agency_id" integer NOT NULL,
	"trip_id" integer,
	"user_id" integer,
	"author_name" varchar(140) NOT NULL,
	"rating" integer DEFAULT 5 NOT NULL,
	"comment" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "safety_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"trip_id" integer,
	"agency_id" integer NOT NULL,
	"vehicle_plate" varchar(24),
	"type" varchar(32) NOT NULL,
	"severity" varchar(16) DEFAULT 'moyenne' NOT NULL,
	"location" varchar(180),
	"speed_kmh" integer,
	"resolved" boolean DEFAULT false NOT NULL,
	"at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seats" (
	"id" serial PRIMARY KEY NOT NULL,
	"trip_id" integer NOT NULL,
	"label" varchar(8) NOT NULL,
	"row" integer NOT NULL,
	"col" integer NOT NULL,
	"zone" varchar(16) DEFAULT 'milieu' NOT NULL,
	"premium" boolean DEFAULT false NOT NULL,
	"side" varchar(12) DEFAULT 'fenetre' NOT NULL,
	"status" varchar(12) DEFAULT 'free' NOT NULL,
	"booking_id" integer
);
--> statement-breakpoint
CREATE TABLE "sos_alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"booking_id" integer,
	"user_id" integer NOT NULL,
	"kind" varchar(24) DEFAULT 'sos' NOT NULL,
	"lat" real,
	"lng" real,
	"message" text,
	"recipients" jsonb NOT NULL,
	"status" varchar(20) DEFAULT 'envoye' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_kind" varchar(16) DEFAULT 'agency' NOT NULL,
	"owner_id" integer NOT NULL,
	"owner_name" varchar(160),
	"plan" varchar(24) NOT NULL,
	"amount" integer NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"method" varchar(20) DEFAULT 'mtn' NOT NULL,
	"transaction_ref" varchar(60) NOT NULL,
	"perks" jsonb NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"renews_at" timestamp,
	CONSTRAINT "subscriptions_transaction_ref_unique" UNIQUE("transaction_ref")
);
--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" serial PRIMARY KEY NOT NULL,
	"booking_id" integer NOT NULL,
	"trip_id" integer NOT NULL,
	"seat_label" varchar(8) NOT NULL,
	"passenger_name" varchar(140) NOT NULL,
	"code" varchar(40) NOT NULL,
	"status" varchar(16) DEFAULT 'valid' NOT NULL,
	"priority_boarding" boolean DEFAULT false NOT NULL,
	"checked_in_at" timestamp,
	"issued_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tickets_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "trips" (
	"id" serial PRIMARY KEY NOT NULL,
	"agency_id" integer NOT NULL,
	"vehicle_id" integer NOT NULL,
	"origin_city_id" integer NOT NULL,
	"dest_city_id" integer NOT NULL,
	"depart_at" timestamp NOT NULL,
	"arrive_at" timestamp NOT NULL,
	"distance_km" integer DEFAULT 240 NOT NULL,
	"price_fcfa" integer NOT NULL,
	"insurance_fcfa" integer DEFAULT 500 NOT NULL,
	"status" varchar(20) DEFAULT 'scheduled' NOT NULL,
	"safety_score" integer DEFAULT 85 NOT NULL,
	"telemetry" jsonb,
	"stops" jsonb NOT NULL,
	"group_discount_pct" integer DEFAULT 10 NOT NULL,
	"co_trip_agency_id" integer,
	"co_trip_revenue_share" integer,
	"premium_window_hours" integer DEFAULT 24 NOT NULL,
	"branch_id" integer,
	"arrival_branch_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(140) NOT NULL,
	"email" varchar(180) NOT NULL,
	"phone" varchar(40),
	"password_hash" text NOT NULL,
	"role" varchar(16) DEFAULT 'traveler' NOT NULL,
	"loyalty_points" integer DEFAULT 0 NOT NULL,
	"trips_count" integer DEFAULT 0 NOT NULL,
	"frequent_member" boolean DEFAULT false NOT NULL,
	"seat_preference" varchar(20) DEFAULT 'fenetre',
	"favorite_agency" varchar(140),
	"language" varchar(8) DEFAULT 'fr' NOT NULL,
	"trusted_contact_name" varchar(140),
	"trusted_contact_phone" varchar(40),
	"selfie_ref" varchar(60),
	"auth_provider" varchar(16) DEFAULT 'password' NOT NULL,
	"agency_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" serial PRIMARY KEY NOT NULL,
	"agency_id" integer NOT NULL,
	"label" varchar(120) NOT NULL,
	"category" varchar(24) DEFAULT 'VIP' NOT NULL,
	"plate" varchar(24) NOT NULL,
	"capacity" integer DEFAULT 45 NOT NULL,
	"columns" integer DEFAULT 4 NOT NULL,
	"amenities" jsonb NOT NULL,
	"driver_name" varchar(140),
	"driver_phone" varchar(40),
	"driver_rating" real DEFAULT 4.5 NOT NULL,
	"driver_trips" integer DEFAULT 0 NOT NULL,
	"driver_since" varchar(40),
	"driver_photo" text,
	"fatigue_alerts" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "waitlist" (
	"id" serial PRIMARY KEY NOT NULL,
	"trip_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"zone" varchar(16) DEFAULT 'milieu' NOT NULL,
	"position" integer DEFAULT 1 NOT NULL,
	"notified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
