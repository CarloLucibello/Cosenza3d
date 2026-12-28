insert into public.testi_consenso (versione, testo) values ('2026-12-28-rilievi',
  'Inviando questo rilievo dichiaro di poter autorizzare l’uso delle foto e autorizzo Cosenza3d a conservare privatamente gli originali e a usare gli scatti per la revisione, la ricostruzione 3D e la creazione di texture, anche per pubblicare i modelli e le texture derivati con i relativi crediti.');

alter table public.contributi
  add column rilievo boolean not null default false,
  add column misure text check (char_length(misure) between 1 and 4000),
  add column lacune text check (char_length(lacune) between 1 and 4000),
  add column condizioni text check (char_length(condizioni) between 1 and 1000),
  add check (case when rilievo then tipo = 'foto' and autore is not null and luogo is not null
    else num_nonnulls(misure, lacune, condizioni) = 0 end);

alter table public.foto
  add column ordine smallint check (ordine between 1 and 60),
  add column ruolo text check (ruolo in ('rilievo', 'verifica')),
  add column etag_originale text,
  add column etag_revisione text,
  add unique (contributo, ordine),
  add check ((ordine is null) = (ruolo is null)),
  add check (ordine is not null or consenso <> '2026-12-28-rilievi'),
  add check ((etag_originale is null) = (etag_revisione is null));

grant select (rilievo, misure, lacune, condizioni) on public.contributi to authenticated;
grant select (ordine, ruolo) on public.foto to authenticated;

create function public.rilievo_inviato(rilievo uuid, autore uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('codice', c.codice, 'stato', c.stato,
    'scaduto', c.stato = 'in_attesa' and c.creato_il <= now() - interval '7 days',
    'foto', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', f.id, 'ordine', f.ordine, 'ruolo', f.ruolo, 'caricata_il', f.caricata_il
    ) order by f.ordine), '[]'::jsonb) from public.foto f where f.contributo = c.id))
  from public.contributi c
  where c.id = rilievo_inviato.rilievo and c.autore = rilievo_inviato.autore and c.rilievo
$$;

create function public.registra_rilievo(dati jsonb, autore uuid) returns jsonb
language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare
  nuovo constant uuid := dati ->> 'id';
  utente constant uuid := registra_rilievo.autore;
  volume bigint;
begin
  if utente is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(utente::text, 0));

  if exists (select from public.contributi where id = nuovo) then
    return public.rilievo_inviato(nuovo, utente);
  end if;

  if jsonb_typeof(dati -> 'foto') is distinct from 'array' or
    dati ->> 'consenso' is distinct from '2026-12-28-rilievi' or
    coalesce(char_length(btrim(dati ->> 'credito')), 0) not between 1 and 120 then
    raise exception 'Rilievo non valido' using errcode = '22023';
  end if;

  if jsonb_array_length(dati -> 'foto') not between 2 and 60 or
    not exists (select from jsonb_array_elements(dati -> 'foto') as f where f ->> 'ruolo' = 'rilievo') or
    not exists (select from jsonb_array_elements(dati -> 'foto') as f where f ->> 'ruolo' = 'verifica') then
    raise exception 'Sequenza non valida' using errcode = '22023';
  end if;

  select sum((f ->> 'byte_originale')::bigint + (f ->> 'byte_revisione')::bigint) into volume
    from jsonb_array_elements(dati -> 'foto') as f;
  if volume > 600000000 then return '{"errore":"volume"}'; end if;

  if (select count(*) from public.contributi where autore = utente and creato_il > now() - interval '1 day') >= 20 or
    (select count(*) from public.contributi where autore = utente and rilievo and creato_il > now() - interval '1 day') >= 3 or
    volume + coalesce((
      select sum(f.byte_originale + f.byte_revisione)
      from public.foto f join public.contributi c on c.id = f.contributo
      where c.autore = utente and c.rilievo and c.creato_il > now() - interval '1 day'
    ), 0) > 600000000 then
    return '{"errore":"limite"}';
  end if;

  insert into public.contributi (id, autore, tipo, stato, luogo, descrizione, riferimento, rilievo, misure, lacune, condizioni)
  values (nuovo, utente, 'foto', 'in_attesa', dati ->> 'luogo', dati ->> 'descrizione', dati ->> 'riferimento',
    true, dati ->> 'misure', dati ->> 'lacune', dati ->> 'condizioni')
  on conflict (id) do nothing;
  if not found then return public.rilievo_inviato(nuovo, utente); end if;

  insert into public.foto (id, contributo, autore, formato, byte_originale, byte_revisione, larghezza, altezza, scattata_il,
    direzione, nord, latitudine, longitudine, gps_origine, gps_precisione, credito, consenso, ordine, ruolo)
  select f.id, nuovo, utente, f.formato, f.byte_originale, f.byte_revisione, f.larghezza, f.altezza, f.scattata_il,
    f.direzione, f.nord, f.latitudine, f.longitudine, f.gps_origine, f.gps_precisione,
    btrim(dati ->> 'credito'), dati ->> 'consenso', n, f.ruolo
  from jsonb_array_elements(dati -> 'foto') with ordinality as scatti(dati_foto, n)
    cross join lateral jsonb_populate_record(null::public.foto, scatti.dati_foto) f;

  return public.rilievo_inviato(nuovo, utente);
end $$;

create function public.file_rilievo(rilievo uuid, autore uuid, foto_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select to_jsonb(f)
  from public.foto f join public.contributi c on c.id = f.contributo
  where c.id = file_rilievo.rilievo and c.autore = file_rilievo.autore and c.rilievo and f.id = foto_id
    and c.stato = 'in_attesa' and c.creato_il > now() - interval '7 days' and f.caricata_il is null
$$;

-- A retry must copy the same verified bytes, even if a previous request completed just one copy.
create function public.fissa_file_rilievo(rilievo uuid, autore uuid, foto_id uuid, originale text, revisione text) returns boolean
language sql set search_path = '' as $$
  with fissata as (
    update public.foto f set etag_originale = originale, etag_revisione = revisione
    from public.contributi c
    where c.id = fissa_file_rilievo.rilievo and c.autore = fissa_file_rilievo.autore and c.rilievo
      and c.stato = 'in_attesa' and c.creato_il > now() - interval '7 days'
      and f.contributo = c.id and f.id = foto_id and f.caricata_il is null
      and (f.etag_originale is null or (f.etag_originale = originale and f.etag_revisione = revisione))
    returning f.id
  )
  select exists (select from fissata)
$$;

create function public.conferma_foto_rilievo(rilievo uuid, autore uuid, foto_id uuid) returns jsonb
language plpgsql set search_path = '' as $$
begin
  perform from public.contributi c
    where c.id = conferma_foto_rilievo.rilievo and c.autore = conferma_foto_rilievo.autore and c.rilievo and c.stato = 'in_attesa'
    for update;
  if found then
    update public.foto f set caricata_il = now(), etag_originale = null, etag_revisione = null
      where f.contributo = rilievo and f.id = foto_id and f.caricata_il is null and f.etag_originale is not null;
    if not exists (select from public.foto f where f.contributo = rilievo and f.caricata_il is null) then
      update public.contributi set stato = 'ricevuto' where id = conferma_foto_rilievo.rilievo;
    end if;
  end if;
  return public.rilievo_inviato(rilievo, conferma_foto_rilievo.autore);
end $$;

create or replace function public.contributo_inviato(contributo uuid, autore uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('codice', c.codice, 'stato', c.stato, 'foto', to_jsonb(f))
  from public.contributi c left join public.foto f on f.contributo = c.id
  where c.id = contributo_inviato.contributo and c.autore is not distinct from contributo_inviato.autore and not c.rilievo
  limit 1
$$;

create or replace function public.conferma_foto(contributo uuid, autore uuid) returns jsonb
language sql set search_path = '' as $$
  update public.foto f set caricata_il = now()
    where f.contributo = conferma_foto.contributo and f.autore = conferma_foto.autore and f.caricata_il is null and f.ordine is null;
  update public.contributi c set stato = 'ricevuto'
    where c.id = conferma_foto.contributo and c.autore = conferma_foto.autore and c.stato = 'in_attesa' and not c.rilievo;
  select public.contributo_inviato(conferma_foto.contributo, conferma_foto.autore);
$$;

create or replace function public.file_da_revisionare(revisore uuid, foto_id uuid, originale boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('chiave', (
    select case when originale then f.chiave_originale else f.chiave_revisione end
    from public.foto f join public.contributi c on c.id = f.contributo
    where f.id = foto_id and f.caricata_il is not null and (
      not c.rilievo or (
        c.stato <> 'in_attesa' and not exists (
          select from public.foto mancante where mancante.contributo = c.id and mancante.caricata_il is null
        )
      )
    )
  ))
  where exists (select from public.revisori r where r.utente = revisore)
$$;

create or replace function public.pulisci_contributi() returns void
language sql set search_path = '' as $$
  delete from public.invii_ospiti where creato_il < now() - interval '1 day';
  delete from public.contributi where stato = 'in_attesa' and not rilievo and creato_il < now() - interval '2 days';
  -- Keep the paths of any files that might have reached the permanent archive.
  delete from public.contributi c
    where c.stato = 'in_attesa' and c.rilievo and c.creato_il < now() - interval '8 days'
      and not exists (select from public.foto f where f.contributo = c.id
        and (f.caricata_il is not null or f.etag_originale is not null));
$$;

revoke all on function public.rilievo_inviato, public.registra_rilievo, public.file_rilievo,
  public.fissa_file_rilievo, public.conferma_foto_rilievo from public, anon, authenticated;
grant execute on function public.rilievo_inviato, public.registra_rilievo, public.file_rilievo,
  public.fissa_file_rilievo, public.conferma_foto_rilievo to service_role;
