create type public.tipo_contributo as enum ('ricostruzione', 'tecnico', 'suggerimento', 'foto');
create type public.stato_contributo as enum ('in_attesa', 'ricevuto', 'in_revisione', 'approvato', 'respinto');

create table public.profili (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  nome text not null check (nome = btrim(nome) and char_length(nome) between 1 and 120),
  link text check (link ~ '^https?://\S+$' and char_length(link) <= 1000),
  creato_il timestamptz not null default now()
);

create table public.testi_consenso (
  versione text primary key,
  testo text not null
);

insert into public.testi_consenso (versione, testo) values ('2026-12-27',
  'La scheda include anche l’originale, che può contenere coordinate GPS e altri metadati. Inviando il contributo autorizzi Cosenza3d a conservarlo privatamente e a utilizzare la foto per la revisione e la creazione di texture del gioco.');

create table public.contributi (
  id uuid primary key default gen_random_uuid(),
  codice text not null unique default 'C3D-' || upper(left(gen_random_uuid()::text, 8)),
  autore uuid references auth.users on delete set null,
  tipo public.tipo_contributo not null,
  stato public.stato_contributo not null default 'ricevuto',
  luogo text check (char_length(luogo) between 1 and 160),
  descrizione text check (char_length(descrizione) between 1 and 4000),
  fonte text check (fonte ~ '^https?://\S+$' and char_length(fonte) <= 1000),
  riferimento text check (riferimento ~ '^[a-z0-9_-]{1,140}$'),
  vista double precision[] check (cardinality(vista) = 5 and array_position(vista, null) is null),
  a_piedi boolean not null default false,
  nota_interna text,
  creato_il timestamptz not null default now(),
  check (num_nonnulls(luogo, descrizione) > 0),
  unique (id, autore)
);
create index on public.contributi (autore, creato_il desc);

-- The composite key only accepts photos of signed-in authors, and blocks the
-- deletion of an account until its photos have been removed from R2.
create table public.foto (
  id uuid primary key default gen_random_uuid(),
  contributo uuid not null,
  autore uuid not null,
  formato text not null check (formato in ('jpg', 'png', 'webp', 'heic', 'avif')),
  chiave_originale text not null generated always as ('originali/' || id::text || '.' || formato) stored,
  chiave_revisione text not null generated always as ('revisione/' || id::text || '.jpg') stored,
  byte_originale integer not null check (byte_originale between 1 and 30000000),
  byte_revisione integer not null check (byte_revisione between 1 and 30000000),
  larghezza integer not null check (larghezza between 1 and 4096),
  altezza integer not null check (altezza between 1 and 4096),
  scattata_il date,
  direzione double precision check (direzione >= 0 and direzione < 360),
  nord text check (nord in ('T', 'M')),
  latitudine double precision check (latitudine between -90 and 90),
  longitudine double precision check (longitudine between -180 and 180),
  gps_origine text check (gps_origine in ('foto', 'attuale', 'manuale')),
  gps_precisione double precision check (gps_precisione >= 0),
  credito text check (char_length(credito) between 1 and 120),
  consenso text not null references public.testi_consenso,
  creato_il timestamptz not null default now(),
  caricata_il timestamptz,
  foreign key (contributo, autore) references public.contributi (id, autore) on delete cascade,
  check (nord is null or direzione is not null),
  check (num_nonnulls(latitudine, longitudine, gps_origine) in (0, 3)),
  check (gps_precisione is null or latitudine is not null)
);
create index on public.foto (contributo, autore);
create index on public.foto (autore);

create table public.utilizzi (
  id bigint generated always as identity primary key,
  foto uuid not null references public.foto,
  elemento text not null check (char_length(elemento) between 1 and 200),
  creato_il timestamptz not null default now(),
  unique (foto, elemento)
);

comment on column public.contributi.stato is 'in_attesa: mancano ancora le foto su R2';
comment on column public.contributi.nota_interna is 'Visibile solo ai responsabili';
comment on column public.foto.caricata_il is 'Vuota finché i file su R2 non sono stati verificati';
comment on column public.foto.nord is 'T: geografico, M: magnetico';
comment on column public.utilizzi.elemento is 'Dove è usata nel gioco, per esempio l’ID del luogo o la texture';

alter table public.profili enable row level security;
alter table public.testi_consenso enable row level security;
alter table public.contributi enable row level security;
alter table public.foto enable row level security;
alter table public.utilizzi enable row level security;

revoke all on public.profili, public.testi_consenso, public.contributi, public.foto, public.utilizzi from anon, authenticated;

grant select, insert, update, delete on public.profili, public.contributi, public.foto, public.utilizzi to service_role;
grant select on public.testi_consenso to service_role;

grant select, insert (nome, link), update (nome, link) on public.profili to authenticated;
grant select (id, codice, tipo, stato, luogo, descrizione, fonte, riferimento, vista, a_piedi, creato_il, autore)
  on public.contributi to authenticated;
grant select (id, contributo, autore, formato, larghezza, altezza, scattata_il, direzione, nord, latitudine, longitudine,
  gps_origine, gps_precisione, credito, consenso, creato_il, caricata_il)
  on public.foto to authenticated;
grant select on public.utilizzi to authenticated;

create policy "Leggi il tuo profilo" on public.profili
  for select to authenticated using (id = (select auth.uid()));
create policy "Crea il tuo profilo" on public.profili
  for insert to authenticated with check (id = (select auth.uid()));
create policy "Modifica il tuo profilo" on public.profili
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Leggi i tuoi contributi" on public.contributi
  for select to authenticated using (autore = (select auth.uid()));
create policy "Leggi le tue foto" on public.foto
  for select to authenticated using (autore = (select auth.uid()));
create policy "Leggi l’uso delle tue foto" on public.utilizzi
  for select to authenticated using (foto in (select f.id from public.foto f where f.autore = (select auth.uid())));
