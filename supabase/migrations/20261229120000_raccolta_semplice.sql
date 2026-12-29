-- A live shot is already clean: one file serves as original and as review copy.
-- Only jpg, because the review key below is originali/<id>.jpg.
alter table public.foto
  alter column byte_revisione drop not null,
  add constraint foto_file_unico check (byte_revisione is not null or (formato = 'jpg' and consenso = '2026-12-28-serie'));
alter table public.foto alter column chiave_revisione set expression as (
  case when byte_revisione is null then 'originali/' || id::text || '.jpg' else 'revisione/' || id::text || '.jpg' end
);
comment on column public.foto.byte_revisione is 'Vuota: il file è uno solo e fa anche da copia per la revisione';

-- The cap covers every registered photo, including those still being uploaded. Change it with a new `create or replace`.
create function public.limite_archivio() returns bigint
language sql stable set search_path = '' as $$ select 50000000000::bigint $$;

create function public.volume_archivio() returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(f.byte_originale + coalesce(f.byte_revisione, 0)), 0) from public.foto f
$$;

-- The lock is held until the end of the registration, so two registrations cannot both take the last bytes.
-- It always comes after the lock on the author: nobody waits for an author while holding this one.
create function public.archivio_pieno(nuovi bigint) returns boolean
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('archivio', 0));
  return nuovi + public.volume_archivio() > public.limite_archivio();
end $$;

create or replace function public.registra_contributo(dati jsonb, autore uuid, mittente text) returns jsonb
language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare
  nuovo constant uuid := dati ->> 'id';
  foto constant jsonb := dati -> 'foto';
  chi constant text := registra_contributo.mittente;
  utente constant uuid := registra_contributo.autore;
begin
  perform pg_advisory_xact_lock(hashtextextended(coalesce(utente::text, chi), 0));

  if exists (select from public.contributi where id = nuovo) then
    return public.contributo_inviato(nuovo, utente);
  end if;

  if utente is not null then
    if (select count(*) from public.contributi where autore = utente and creato_il > now() - interval '1 day') >= 20 then
      return '{"errore": "limite"}';
    end if;
  else
    if (select count(*) from public.invii_ospiti where mittente = chi and creato_il > now() - interval '1 day') >= 5
      or (select count(*) from public.invii_ospiti where creato_il > now() - interval '1 day') >= 200 then
      return '{"errore": "limite"}';
    end if;
  end if;

  if foto is not null and public.archivio_pieno(
    coalesce((foto ->> 'byte_originale')::bigint, 0) + coalesce((foto ->> 'byte_revisione')::bigint, 0)
  ) then
    return '{"errore": "archivio"}';
  end if;

  if utente is null then
    insert into public.invii_ospiti (mittente) values (chi);
  end if;

  insert into public.contributi (id, autore, tipo, stato, luogo, descrizione, fonte, riferimento, vista, a_piedi)
  values (
    nuovo, utente, (dati ->> 'tipo')::public.tipo_contributo,
    case when foto is null then 'ricevuto' else 'in_attesa' end::public.stato_contributo,
    dati ->> 'luogo', dati ->> 'descrizione', dati ->> 'fonte', dati ->> 'riferimento',
    (select array_agg(v::double precision order by n) from jsonb_array_elements_text(dati -> 'vista') with ordinality as t (v, n)),
    coalesce((dati ->> 'a_piedi')::boolean, false)
  );

  if foto is not null then
    insert into public.foto (contributo, autore, formato, byte_originale, byte_revisione, larghezza, altezza, scattata_il,
      direzione, nord, latitudine, longitudine, gps_origine, gps_precisione, credito, consenso)
    select nuovo, utente, f.formato, f.byte_originale, f.byte_revisione, f.larghezza, f.altezza, f.scattata_il,
      f.direzione, f.nord, f.latitudine, f.longitudine, f.gps_origine, f.gps_precisione, f.credito, f.consenso
    from jsonb_populate_record(null::public.foto, foto) f;
  end if;

  return public.contributo_inviato(nuovo, utente);
end $$;

create or replace function public.registra_rilievo(dati jsonb, autore uuid) returns jsonb
language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare
  nuovo constant uuid := dati ->> 'id';
  utente constant uuid := registra_rilievo.autore;
  serie constant boolean := coalesce(dati ->> 'consenso' = '2026-12-28-serie', false);
  volume bigint;
  numero integer;
begin
  if utente is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(utente::text, 0));

  if exists (select from public.contributi where id = nuovo) then
    return public.rilievo_inviato(nuovo, utente);
  end if;

  if jsonb_typeof(dati -> 'foto') is distinct from 'array' or
    (serie and (dati ->> 'consenso' is distinct from '2026-12-28-serie' or
      not coalesce(dati ->> 'modo' in ('libera', 'palazzo', 'strada', 'galleria', 'rilievo'), false))) or
    (not serie and dati ->> 'consenso' is distinct from '2026-12-28-rilievi') or
    coalesce(char_length(btrim(dati ->> 'credito')), 0) not between 1 and 120 then
    raise exception 'Rilievo non valido' using errcode = '22023';
  end if;

  numero := jsonb_array_length(dati -> 'foto');
  if numero not between (case when serie then 1 else 2 end) and 60 or
    (serie and exists (select from jsonb_array_elements(dati -> 'foto') with ordinality as scatti(f, n)
      where f ->> 'ruolo' is distinct from case when n % 8 = 0 then 'verifica' else 'rilievo' end)) or
    (not serie and (not exists (select from jsonb_array_elements(dati -> 'foto') as f where f ->> 'ruolo' = 'rilievo') or
      not exists (select from jsonb_array_elements(dati -> 'foto') as f where f ->> 'ruolo' = 'verifica'))) then
    raise exception 'Sequenza non valida' using errcode = '22023';
  end if;

  if serie and dati ? 'edificio' and (
    jsonb_typeof(dati -> 'edificio') is distinct from 'string' or
    coalesce(char_length(btrim(dati ->> 'edificio')), 0) not between 1 and 80
  ) then
    raise exception 'Edificio non valido' using errcode = '22023';
  end if;

  select sum(coalesce((f ->> 'byte_originale')::bigint, 0) + coalesce((f ->> 'byte_revisione')::bigint, 0)) into volume
    from jsonb_array_elements(dati -> 'foto') as f;
  if volume > 600000000 then return '{"errore":"volume"}'; end if;

  if (not serie and (select count(*) from public.contributi where autore = utente and creato_il > now() - interval '1 day') >= 20) or
    (serie and (select count(*) from public.contributi where autore = utente and modo is not null
      and creato_il > now() - interval '1 day') >= 60) or
    (not serie and (select count(*) from public.contributi where autore = utente and rilievo and modo is null
      and creato_il > now() - interval '1 day') >= 3) or
    (serie and volume + coalesce((
      select sum(f.byte_originale + coalesce(f.byte_revisione, 0))
      from public.foto f join public.contributi c on c.id = f.contributo
      where c.autore = utente and c.modo is not null and c.creato_il > now() - interval '1 day'
    ), 0) > 2000000000) or
    (not serie and volume + coalesce((
      select sum(f.byte_originale + coalesce(f.byte_revisione, 0))
      from public.foto f join public.contributi c on c.id = f.contributo
      where c.autore = utente and c.rilievo and c.modo is null and c.creato_il > now() - interval '1 day'
    ), 0) > 600000000) then
    return '{"errore":"limite"}';
  end if;

  if public.archivio_pieno(volume) then return '{"errore":"archivio"}'; end if;

  insert into public.contributi (id, autore, tipo, stato, luogo, descrizione, riferimento, rilievo, misure, lacune, condizioni, modo, edificio)
  values (nuovo, utente, 'foto', 'in_attesa', dati ->> 'luogo', dati ->> 'descrizione', dati ->> 'riferimento',
    true, dati ->> 'misure', dati ->> 'lacune', dati ->> 'condizioni', case when serie then dati ->> 'modo' end,
    case when serie then nullif(btrim(dati ->> 'edificio'), '') end)
  on conflict (id) do nothing;
  if not found then return public.rilievo_inviato(nuovo, utente); end if;

  insert into public.foto (id, contributo, autore, formato, byte_originale, byte_revisione, larghezza, altezza, scattata_il,
    istante, direzione, nord, inclinazione, latitudine, longitudine, gps_origine, gps_precisione, credito, consenso, ordine, ruolo)
  select f.id, nuovo, utente, f.formato, f.byte_originale, f.byte_revisione, f.larghezza, f.altezza, f.scattata_il,
    f.istante, f.direzione, f.nord, f.inclinazione, f.latitudine, f.longitudine, f.gps_origine, f.gps_precisione,
    btrim(dati ->> 'credito'), dati ->> 'consenso', n, f.ruolo
  from jsonb_array_elements(dati -> 'foto') with ordinality as scatti(dati_foto, n)
    cross join lateral jsonb_populate_record(null::public.foto, scatti.dati_foto) f;

  return public.rilievo_inviato(nuovo, utente);
end $$;

-- A retry must copy the same verified bytes, even if a previous request completed just one copy.
-- A photo with a single file has no separate review copy: its etag is recorded twice to keep the pair together.
create or replace function public.fissa_file_rilievo(rilievo uuid, autore uuid, foto_id uuid, originale text, revisione text) returns boolean
language sql set search_path = '' as $$
  with fissata as (
    update public.foto f set etag_originale = originale,
      etag_revisione = case when f.byte_revisione is null then originale else revisione end
    from public.contributi c
    where c.id = fissa_file_rilievo.rilievo and c.autore = fissa_file_rilievo.autore and c.rilievo
      and c.stato = 'in_attesa' and c.creato_il > now() - interval '7 days'
      and f.contributo = c.id and f.id = foto_id and f.caricata_il is null
      and (f.etag_originale is null or (f.etag_originale = originale
        and f.etag_revisione is not distinct from case when f.byte_revisione is null then originale else revisione end))
    returning f.id
  )
  select exists (select from fissata)
$$;

-- Reviewers only: nobody else gets even the list. The author's email, id and the internal note never leave.
create function public.elenco_revisione(revisore uuid, stati text[], prima_di timestamptz) returns jsonb
language sql stable set search_path = '' as $$
  with pagina as (
    select c.* from public.contributi c
    where c.stato <> 'in_attesa' and c.stato::text = any (stati) and (prima_di is null or c.creato_il < prima_di)
    order by c.creato_il desc, c.id desc
    limit 51
  )
  select jsonb_build_object(
    'contributi', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'codice', p.codice, 'tipo', p.tipo, 'stato', p.stato, 'luogo', p.luogo,
        'descrizione', p.descrizione, 'fonte', p.fonte, 'riferimento', p.riferimento, 'modo', p.modo,
        'edificio', p.edificio, 'vista', p.vista, 'a_piedi', p.a_piedi,
        'creato_il', to_char(p.creato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'credito', (select f.credito from public.foto f where f.contributo = p.id order by f.ordine, f.creato_il, f.id limit 1),
        -- A series is readable only when it is complete, as in file_da_revisionare.
        'foto', coalesce((select jsonb_agg(f.id order by f.ordine, f.creato_il, f.id) from public.foto f
          where f.contributo = p.id and f.caricata_il is not null and (not p.rilievo or not exists (
            select from public.foto mancante where mancante.contributo = p.id and mancante.caricata_il is null
          ))), '[]'::jsonb),
        'usate', (select count(distinct u.foto) from public.utilizzi u join public.foto f on f.id = u.foto where f.contributo = p.id)
      ) order by p.creato_il desc, p.id desc)
      from (select * from pagina order by creato_il desc, id desc limit 50) p
    ), '[]'::jsonb),
    'altri', (select count(*) > 50 from pagina),
    'archivio', jsonb_build_object('byte', public.volume_archivio(), 'limite', public.limite_archivio())
  )
  where exists (select from public.revisori r where r.utente = revisore)
$$;

-- A card still waiting for its photos belongs to the author's upload, not to the review.
create function public.cambia_stato_revisione(revisore uuid, contributo uuid, nuovo public.stato_contributo) returns jsonb
language plpgsql set search_path = '' as $$
declare
  attuale public.stato_contributo;
begin
  if not exists (select from public.revisori r where r.utente = revisore) then return null; end if;
  if nuovo = 'in_attesa' then
    raise exception 'Stato non valido' using errcode = '22023';
  end if;

  select c.stato into attuale from public.contributi c where c.id = cambia_stato_revisione.contributo for update;
  if not found then return '{"errore":"assente"}'; end if;
  if attuale = 'in_attesa' then return '{"errore":"in_attesa"}'; end if;

  update public.contributi c set stato = nuovo where c.id = cambia_stato_revisione.contributo;
  return jsonb_build_object('id', cambia_stato_revisione.contributo, 'stato', nuovo);
end $$;

revoke all on function public.limite_archivio, public.volume_archivio, public.archivio_pieno,
  public.registra_contributo, public.registra_rilievo, public.fissa_file_rilievo,
  public.elenco_revisione, public.cambia_stato_revisione from public, anon, authenticated;
grant execute on function public.limite_archivio, public.volume_archivio, public.archivio_pieno,
  public.registra_contributo, public.registra_rilievo, public.fissa_file_rilievo,
  public.elenco_revisione, public.cambia_stato_revisione to service_role;
