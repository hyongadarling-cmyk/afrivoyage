-- Position en direct des bus (suivi). À exécuter dans Supabase (SQL Editor).
create table if not exists trip_positions (
  trip_id integer primary key,
  lat double precision not null,
  lng double precision not null,
  speed_kmh real,
  updated_at timestamp not null default now()
);
alter table trip_positions enable row level security;
drop policy if exists app_all on trip_positions;
create policy app_all on trip_positions for all to afrivoyage_app using (true) with check (true);
grant select, insert, update, delete on trip_positions to afrivoyage_app;
