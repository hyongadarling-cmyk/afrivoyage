-- Fiche pro des agences : logo, contacts, adresse. À exécuter dans Supabase (SQL Editor).
create table if not exists agency_profiles (
  agency_id integer primary key,
  logo_url text,
  phone varchar(40),
  whatsapp varchar(40),
  email varchar(160),
  address varchar(220),
  website varchar(160),
  founded_year integer,
  services jsonb not null default '[]'::jsonb,
  updated_at timestamp not null default now()
);
grant select, insert, update, delete on agency_profiles to afrivoyage_app;
