-- Only a focal length and a series-local number. Device identifiers stay out of the database.
alter table public.foto
  add column focale_35 smallint check (focale_35 between 11 and 200),
  add column gruppo_ottico smallint check (gruppo_ottico between 1 and 60);

grant select (focale_35, gruppo_ottico) on public.foto to authenticated;

create or replace function public.registra_rilievo(dati jsonb, autore uuid) returns jsonb
language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare
  nuovo constant uuid := dati ->> 'id';
  utente constant uuid := registra_rilievo.autore;
  versione constant text := dati ->> 'consenso';
  serie constant boolean := coalesce(versione in ('2026-12-28-serie', '2026-12-30-serie', '2027-01-01-serie', '2026-12-30-verifica'), false);
  riservata constant boolean := coalesce(dati -> 'solo_verifica' = 'true'::jsonb, false);
  volume bigint;
  numero integer;
begin
  if utente is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(utente::text, 0));

  if jsonb_typeof(dati -> 'foto') is distinct from 'array' or
    (serie and not coalesce(dati ->> 'modo' in ('libera', 'palazzo', 'strada', 'galleria', 'rilievo'), false)) or
    (versione = '2026-12-30-verifica' and not riservata) or
    (versione in ('2026-12-30-serie', '2027-01-01-serie') and riservata) or
    (not serie and versione is distinct from '2026-12-28-rilievi') or
    (dati ? 'solo_verifica' and (not serie or jsonb_typeof(dati -> 'solo_verifica') is distinct from 'boolean'
      or (riservata and dati ->> 'modo' is distinct from 'strada'))) or
    coalesce(char_length(btrim(dati ->> 'credito')), 0) not between 1 and 120 then
    raise exception 'Rilievo non valido' using errcode = '22023';
  end if;

  numero := jsonb_array_length(dati -> 'foto');
  if numero not between (case when serie then 1 else 2 end) and 60 or
    (serie and exists (select from jsonb_array_elements(dati -> 'foto') with ordinality as scatti(f, n)
      where f ->> 'ruolo' is distinct from case when riservata or n % 8 = 0 then 'verifica' else 'rilievo' end)) or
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

  if exists (select from public.contributi where id = nuovo) then
    if exists (select from public.contributi c where c.id = nuovo and c.autore = utente and c.solo_verifica <> riservata) then
      raise exception 'La destinazione della serie è già fissata' using errcode = '22023';
    end if;
    if exists (select from public.foto f where f.contributo = nuovo and f.autore = utente and f.consenso <> versione) then
      raise exception 'Il consenso della serie è già fissato' using errcode = '22023';
    end if;
    return public.rilievo_inviato(nuovo, utente);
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

  insert into public.contributi (id, autore, tipo, stato, luogo, descrizione, riferimento, rilievo, misure, lacune, condizioni, modo, edificio, solo_verifica)
  values (nuovo, utente, 'foto', 'in_attesa', dati ->> 'luogo', dati ->> 'descrizione', dati ->> 'riferimento',
    true, dati ->> 'misure', dati ->> 'lacune', dati ->> 'condizioni', case when serie then dati ->> 'modo' end,
    case when serie then nullif(btrim(dati ->> 'edificio'), '') end, riservata)
  on conflict (id) do nothing;
  if not found then return public.rilievo_inviato(nuovo, utente); end if;

  insert into public.foto (id, contributo, autore, formato, byte_originale, byte_revisione, larghezza, altezza, scattata_il,
    istante, direzione, nord, inclinazione, latitudine, longitudine, gps_origine, gps_precisione, focale_35, gruppo_ottico, credito, consenso, ordine, ruolo)
  select f.id, nuovo, utente, f.formato, f.byte_originale, f.byte_revisione, f.larghezza, f.altezza, f.scattata_il,
    f.istante, f.direzione, f.nord, f.inclinazione, f.latitudine, f.longitudine, f.gps_origine, f.gps_precisione,
    case when f.ruolo = 'rilievo' then f.focale_35 end, case when f.ruolo = 'rilievo' then f.gruppo_ottico end,
    btrim(dati ->> 'credito'), versione, n, f.ruolo
  from jsonb_array_elements(dati -> 'foto') with ordinality as scatti(dati_foto, n)
    cross join lateral jsonb_populate_record(null::public.foto, scatti.dati_foto) f;

  return public.rilievo_inviato(nuovo, utente);
end $$;

create or replace function public.file_da_revisionare(revisore uuid, foto_id uuid, originale boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'chiave', (select case when originale then f.chiave_originale else f.chiave_revisione end
      from public.foto f join public.contributi c on c.id = f.contributo
      where f.id = foto_id and f.caricata_il is not null and (
        not c.rilievo or (c.stato <> 'in_attesa' and not exists (
          select from public.foto mancante where mancante.contributo = c.id and mancante.caricata_il is null
        ))
      )),
    'metadati', (select case when c.rilievo then jsonb_build_object(
      'serie', jsonb_build_object('id', c.id, 'luogo', c.luogo, 'riferimento', c.riferimento, 'modo', c.modo,
        'edificio', c.edificio, 'credito', f.credito, 'consenso', f.consenso, 'descrizione', c.descrizione,
        'misure', c.misure, 'lacune', c.lacune, 'condizioni', c.condizioni, 'codice', c.codice) ||
        case when f.consenso in ('2026-12-28-serie', '2026-12-30-serie', '2027-01-01-serie', '2026-12-30-verifica') then jsonb_build_object('solo_verifica', c.solo_verifica, 'scatti', (
          select coalesce(jsonb_agg(t.id order by t.ordine), '[]'::jsonb)
          from public.foto t where t.contributo = c.id
        )) else '{}'::jsonb end,
      'foto', jsonb_build_object('id', f.id, 'ordine', f.ordine, 'ruolo', f.ruolo, 'formato', f.formato,
        'byte_originale', f.byte_originale, 'byte_revisione', f.byte_revisione, 'larghezza', f.larghezza,
        'altezza', f.altezza, 'scattata_il', f.scattata_il, 'istante', f.istante, 'direzione', f.direzione,
        'nord', f.nord, 'inclinazione', f.inclinazione, 'latitudine', f.latitudine, 'longitudine', f.longitudine,
        'gps_origine', f.gps_origine, 'gps_precisione', f.gps_precisione) ||
        jsonb_strip_nulls(jsonb_build_object('focale_35', f.focale_35, 'gruppo_ottico', f.gruppo_ottico))
    ) end from public.foto f join public.contributi c on c.id = f.contributo
      where f.id = foto_id and f.caricata_il is not null and (
        not c.rilievo or (c.stato <> 'in_attesa' and not exists (
          select from public.foto mancante where mancante.contributo = c.id and mancante.caricata_il is null
        ))
      ))
  )
  where exists (select from public.revisori r where r.utente = revisore)
$$;

create or replace function public.scatti_da_decidere() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    -- The first contributions did not number their photos.
    'foto', f.id, 'ordine', coalesce(f.ordine, 1 + (select count(*) from public.foto t where t.contributo = c.id and (t.creato_il, t.id) < (f.creato_il, f.id))), 'contributo', c.id, 'codice', c.codice, 'stato', c.stato, 'modo', c.modo,
    'edificio', c.edificio, 'riferimento', c.riferimento, 'decisa_con', f.decisa_con, 'chiave', f.chiave_revisione,
    'larghezza', f.larghezza, 'altezza', f.altezza, 'latitudine', f.latitudine, 'longitudine', f.longitudine,
    'gps_precisione', f.gps_precisione, 'direzione', f.direzione, 'nord', f.nord, 'inclinazione', f.inclinazione,
    'viste', coalesce((select jsonb_agg(jsonb_build_object('soggetto', v.soggetto, 'vista', v.vista, 'origine', v.origine, 'p', v.p)
      order by v.principale desc, v.soggetto) from public.viste v where v.foto = f.id), '[]'::jsonb)
  ) || jsonb_strip_nulls(jsonb_build_object('focale_35', f.focale_35, 'gruppo_ottico', f.gruppo_ottico))
    order by c.creato_il, c.id, f.ordine, f.id), '[]'::jsonb)
  from public.foto f join public.contributi c on c.id = f.contributo
  where c.stato in ('ricevuto', 'in_revisione', 'approvato') and not c.solo_verifica and f.ruolo is distinct from 'verifica'
    and not exists (select from public.foto t where t.contributo = c.id and t.caricata_il is null)
$$;

create or replace function public.elenco_revisione(revisore uuid, stati text[], prima_di timestamptz) returns jsonb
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
        'edificio', p.edificio, 'solo_verifica', p.solo_verifica, 'vista', p.vista, 'a_piedi', p.a_piedi,
        'cattura', p.cattura is not null, 'soggetto', p.soggetto_catalogo,
        'viste', (select jsonb_object_agg(r.foto, r.soggetti) from (
          select v.foto, jsonb_agg(jsonb_build_object('soggetto', v.soggetto, 'vista', v.vista, 'origine', v.origine)
            order by v.principale desc, v.soggetto) as soggetti
          from public.viste v join public.foto f on f.id = v.foto where f.contributo = p.id group by v.foto
        ) r),
        'scatti', coalesce((select jsonb_object_agg(f.id, jsonb_build_object(
          'larghezza', f.larghezza, 'altezza', f.altezza, 'latitudine', f.latitudine, 'longitudine', f.longitudine,
          'gps_precisione', f.gps_precisione, 'direzione', f.direzione, 'nord', f.nord, 'inclinazione', f.inclinazione
        ) || jsonb_strip_nulls(jsonb_build_object('focale_35', f.focale_35))) from public.foto f
          where f.contributo = p.id and not p.solo_verifica and f.caricata_il is not null and f.ruolo is distinct from 'verifica'), '{}'::jsonb),
        'riservate', coalesce((select jsonb_agg(f.id) from public.foto f
          where f.contributo = p.id and f.ruolo = 'verifica' and f.caricata_il is not null
            and not exists (select from public.foto t where t.contributo = p.id and t.caricata_il is null)), '[]'::jsonb),
        'creato_il', to_char(p.creato_il at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'credito', (select f.credito from public.foto f where f.contributo = p.id order by f.ordine, f.creato_il, f.id limit 1),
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
