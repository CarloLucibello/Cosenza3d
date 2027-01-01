-- One row for each building or place shown in a photo. The main one counts for the sector totals.
create table public.viste (
  foto uuid not null references public.foto on delete cascade,
  soggetto text not null check (
    soggetto ~ '^(edificio-[a-z0-9_-]+(:[0-9]+)?|settore-[a-z][0-9]+|[a-z0-9-]+_[a-z0-9_-]+)$' and char_length(soggetto) <= 140
  ),
  vista text not null check (vista in ('frontale', 'scorcio', 'dettaglio', 'alto', 'incerta')),
  principale boolean not null default false,
  primary key (foto, soggetto)
);
create unique index viste_principale on public.viste (foto) where principale;
comment on table public.viste is 'Palazzi e luoghi che ogni foto mostra. Si scrive solo con approva_catalogo e registra_usi';

alter table public.viste enable row level security;
revoke all on public.viste from public, anon, authenticated, service_role;
grant select on public.viste to service_role;

insert into public.viste (foto, soggetto, vista, principale)
  select f.id, c.soggetto_catalogo, f.vista_catalogo, true
  from public.foto f join public.contributi c on c.id = f.contributo
  where f.vista_catalogo is not null and c.soggetto_catalogo is not null;
comment on column public.foto.vista_catalogo is 'Non più usata: le viste sono nella tabella viste';
comment on column public.contributi.soggetto_catalogo is 'Soggetto principale della serie. Quelli di ogni foto sono nella tabella viste';

create or replace function public.approva_catalogo(scheda uuid, soggetto text, viste jsonb,
  atteso public.stato_contributo, recupera boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  revisore constant uuid := auth.uid();
  c public.contributi;
  attese jsonb;
begin
  if not exists (select from public.revisori r where r.utente = revisore) then
    raise exception 'Revisore richiesto' using errcode = '42501';
  end if;
  select * into c from public.contributi where id = scheda for update;
  if not found or c.solo_verifica or c.stato = 'in_attesa' or exists (
    select from public.foto where contributo = scheda and caricata_il is null
  ) then
    raise exception 'Scheda non catalogabile' using errcode = '22023';
  end if;
  -- Neither a stale edit nor recovery of an old approval may reverse a later decision.
  -- A subject without rows is a decision too: no photo shows a known building.
  if c.stato is distinct from atteso then return null; end if;
  if recupera and (c.stato <> 'approvato' or c.soggetto_catalogo is not null or exists (
    select from public.viste v join public.foto f on f.id = v.foto where f.contributo = scheda
  )) then return null; end if;

  select jsonb_object_agg(f.id, true) into attese from public.foto f
    where f.contributo = scheda and f.ruolo is distinct from 'verifica';
  if attese is null or jsonb_typeof(viste) is distinct from 'object' or
    (select jsonb_object_agg(key, true) from jsonb_each(viste)) is distinct from attese or
    exists (select from jsonb_each(viste) e where case jsonb_typeof(e.value)
      when 'string' then false
      when 'array' then (
        select count(*) > 12 or count(distinct p.voce ->> 'soggetto') < count(*) or bool_or(p.voce <> jsonb_build_object(
          'soggetto', coalesce(p.voce ->> 'soggetto', ''), 'vista', coalesce(p.voce ->> 'vista', '')))
        from jsonb_array_elements(e.value) as p (voce))
      else true end) then
    raise exception 'Controlla le viste della serie' using errcode = '22023';
  end if;
  delete from public.viste v using public.foto f where f.id = v.foto and f.contributo = scheda;
  -- A plain string is the earlier form: one view of the subject of the series.
  insert into public.viste (foto, soggetto, vista, principale)
    select e.key::uuid, p.voce ->> 'soggetto', p.voce ->> 'vista', p.ordine = 1
    from jsonb_each(viste) e, jsonb_array_elements(case
      when jsonb_typeof(e.value) = 'array' then e.value
      when soggetto is null then '[]'
      else jsonb_build_array(jsonb_build_object('soggetto', soggetto, 'vista', e.value))
    end) with ordinality as p (voce, ordine);
  update public.contributi set soggetto_catalogo = soggetto where id = scheda;
  return public.cambia_stato_revisione(revisore, scheda, 'approvato');
end $$;

-- Two public aggregates: every subject a photo shows, and each photo once under its main subject.
create function public.viste_raccolta() returns jsonb
language sql stable security definer set search_path = '' as $$
  with conteggi as (
    select v.soggetto, v.vista, count(*) as tutte, count(*) filter (where v.principale) as principali
    from public.viste v join public.foto f on f.id = v.foto join public.contributi c on c.id = f.contributo
    where c.stato = 'approvato' and not c.solo_verifica
      and f.ruolo is distinct from 'verifica' and f.caricata_il is not null
    group by 1, 2
  )
  select jsonb_build_object(
    'soggetti', coalesce(jsonb_object_agg(soggetto, tutte), '{}'::jsonb),
    'principali', coalesce(jsonb_object_agg(soggetto, principali) filter (where principali is not null), '{}'::jsonb)
  ) from (
    select soggetto, jsonb_object_agg(vista, tutte) as tutte,
      jsonb_object_agg(vista, principali) filter (where principali > 0) as principali
    from conteggi group by soggetto
  ) per_soggetto
$$;
revoke all on function public.viste_raccolta from public, anon, authenticated, service_role;
grant execute on function public.viste_raccolta to anon, authenticated, service_role;

-- For the pages opened before viste_raccolta existed.
create or replace function public.catalogo_raccolta() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.viste_raccolta() -> 'principali'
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
          select v.foto, jsonb_agg(jsonb_build_object('soggetto', v.soggetto, 'vista', v.vista)
            order by v.principale desc, v.soggetto) as soggetti
          from public.viste v join public.foto f on f.id = v.foto where f.contributo = p.id group by v.foto
        ) r),
        'scatti', coalesce((select jsonb_object_agg(f.id, jsonb_build_object(
          'larghezza', f.larghezza, 'altezza', f.altezza, 'latitudine', f.latitudine, 'longitudine', f.longitudine,
          'gps_precisione', f.gps_precisione, 'direzione', f.direzione, 'nord', f.nord, 'inclinazione', f.inclinazione
        )) from public.foto f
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

create or replace function public.registra_usi(voci jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  voce jsonb;
  scheda public.contributi;
  soggetto text;
  scelte boolean;
  da_avvisare jsonb := '[]';
  sconosciuti jsonb := '[]';
  senza_mappa jsonb := '[]';
begin
  for voce in select value from jsonb_array_elements(voci) loop
    select * into scheda from public.contributi c
      where c.codice = voce ->> 'codice' and c.stato not in ('in_attesa', 'respinto') and not c.solo_verifica for update;
    if not found then
      sconosciuti := sconosciuti || jsonb_build_array(voce ->> 'codice');
      continue;
    end if;
    update public.contributi set stato = 'approvato' where id = scheda.id and stato <> 'approvato';
    -- Verification shots only check the result.
    insert into public.utilizzi (foto, elemento)
      select f.id, e.elemento from public.foto f, jsonb_array_elements_text(voce -> 'elementi') as e (elemento)
      where f.contributo = scheda.id and f.caricata_il is not null and f.ruolo is distinct from 'verifica'
      on conflict do nothing;

    -- The Regia has the last word: once a view is chosen there, the list no longer counts.
    -- Null without rows. A subject without rows means that the Regia left every photo out.
    select bool_or(v.vista <> 'incerta') into scelte
      from public.viste v join public.foto f on f.id = v.foto where f.contributo = scheda.id;
    if scelte is null and scheda.soggetto_catalogo is null or not scelte and voce ? 'mappa' then
      -- A submitted reference may be anything: one the map cannot hold must not stop the other contributions.
      select s.chiave into soggetto
        from unnest(array[voce #>> '{mappa,soggetto}', scheda.soggetto_catalogo, 'edificio-' || scheda.edificio, scheda.riferimento])
          with ordinality as s (chiave, ordine)
        where s.chiave ~ '^(edificio-[a-z0-9_-]+(:[0-9]+)?|settore-[a-z][0-9]+|[a-z0-9-]+_[a-z0-9_-]+)$' and char_length(s.chiave) <= 140
        order by s.ordine limit 1;
      update public.contributi c set soggetto_catalogo = soggetto
        where c.id = scheda.id and c.soggetto_catalogo is distinct from soggetto;
      delete from public.viste v using public.foto f where f.id = v.foto and f.contributo = scheda.id;
      insert into public.viste (foto, soggetto, vista, principale)
        select f.id, soggetto, coalesce((
          select e.key from jsonb_each(voce #> '{mappa,viste}') e where e.value @> to_jsonb(f.ordine) limit 1
        ), 'incerta'), true
        from public.foto f
        where f.contributo = scheda.id and soggetto is not null and f.caricata_il is not null and f.ruolo is distinct from 'verifica';
      if soggetto is null and exists (select from public.foto f where f.contributo = scheda.id
        and f.caricata_il is not null and f.ruolo is distinct from 'verifica') then
        senza_mappa := senza_mappa || jsonb_build_array(scheda.codice);
      end if;
    end if;

    if exists (select from auth.users u where u.id = scheda.autore and u.email <> '')
      and not exists (select from public.profili p where p.id = scheda.autore and not p.avvisi)
      and not exists (select from public.avvisi a where a.contributo = scheda.id and (a.stato <> 'non_riuscito' or a.tentativi >= 20)) then
      da_avvisare := da_avvisare || jsonb_build_object('contributo', scheda.id, 'codice', scheda.codice,
        'foto', (select count(*) from public.foto f where f.contributo = scheda.id and f.caricata_il is not null));
    end if;
  end loop;
  return jsonb_build_object('avvisi', da_avvisare, 'sconosciuti', sconosciuti, 'senza_mappa', senza_mappa);
end $$;
