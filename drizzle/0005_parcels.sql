-- Colis envoyés par bus. À exécuter dans Supabase (SQL Editor).
create table if not exists parcels (
  id serial primary key,
  code varchar(20) not null unique,
  agency_id integer not null,
  trip_id integer,
  sender_name varchar(120) not null,
  sender_phone varchar(40) not null,
  receiver_name varchar(120) not null,
  receiver_phone varchar(40) not null,
  description varchar(240) not null,
  price_fcfa integer not null default 0,
  status varchar(16) not null default 'depose',
  created_at timestamp not null default now(),
  updated_at timestamp not null default now()
);
create index if not exists parcels_agency_idx on parcels (agency_id, created_at desc);
alter table parcels enable row level security;
drop policy if exists app_all on parcels;
create policy app_all on parcels for all to afrivoyage_app using (true) with check (true);
grant select, insert, update, delete on parcels to afrivoyage_app;
grant usage, select on all sequences in schema public to afrivoyage_app;
