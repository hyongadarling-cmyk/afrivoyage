-- Favoris, messagerie et quartiers : à exécuter dans Supabase (SQL Editor). Sans danger si les tables existent déjà.
create table if not exists favorites (
  id serial primary key,
  user_id integer not null,
  kind varchar(16) not null,
  ref varchar(160) not null,
  created_at timestamp not null default now()
);
create index if not exists favorites_user_idx on favorites (user_id);

create table if not exists conversations (
  id serial primary key,
  user_id integer not null,
  partner_id integer,
  agency_id integer,
  last_message_at timestamp not null default now(),
  last_preview varchar(140) not null default '',
  created_at timestamp not null default now()
);

create table if not exists messages (
  id serial primary key,
  conversation_id integer not null,
  sender_id integer not null,
  body varchar(1000) not null,
  read_at timestamp,
  created_at timestamp not null default now()
);

create table if not exists neighborhoods (
  id serial primary key,
  city varchar(90) not null,
  name varchar(120) not null,
  lat real,
  lng real,
  created_at timestamp not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['favorites','conversations','messages','neighborhoods'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists app_all on %I', t);
    execute format('create policy app_all on %I for all to afrivoyage_app using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on %I to afrivoyage_app', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to afrivoyage_app;
