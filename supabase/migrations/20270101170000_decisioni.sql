-- The views decide themselves: each row says who decided it and how sure it was, so that a better method may change its mind.
alter table public.viste
  drop constraint viste_vista_check,
  add constraint viste_vista_check check (vista in ('frontale', 'scorcio', 'dettaglio', 'alto', 'incerta', 'assente')),
  add column origine text not null default 'calcolo' check (origine in ('calcolo', 'revisione', 'persona')),
  add column p real check (p between 0 and 1),
  add constraint viste_principale_presente check (not (principale and vista = 'assente'));
comment on column public.viste.vista is '«assente» ricorda che il soggetto, proposto dal calcolo, nella foto non si vede. Non si conta';
comment on column public.viste.origine is 'calcolo: dai dati del telefono. revisione: dal file scripts/raccolta/revisioni.json. persona: dalla Regia, e nessun calcolo la cambia';
comment on column public.viste.p is 'Quota delle posizioni plausibili del telefono da cui il soggetto si vede, secondo l’ultimo calcolo';
comment on table public.viste is 'Palazzi e luoghi che ogni foto mostra. Si scrive solo con registra_decisioni e approva_catalogo';
-- So far a view was chosen by looking at the photo.
update public.viste set origine = 'revisione' where vista <> 'incerta';

alter table public.foto add column decisa_con text;
comment on column public.foto.decisa_con is 'Impronta del metodo e dei dati con cui si sono decise le viste: se cambia, la foto si ricalcola';

-- Every shot that counts, with what is already decided. Only for the job that decides and for whoever maintains the game.
create function public.scatti_da_decidere() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    -- The first contributions did not number their photos.
    'foto', f.id, 'ordine', coalesce(f.ordine, 1 + (select count(*) from public.foto t where t.contributo = c.id and (t.creato_il, t.id) < (f.creato_il, f.id))), 'contributo', c.id, 'codice', c.codice, 'stato', c.stato, 'modo', c.modo,
    'edificio', c.edificio, 'riferimento', c.riferimento, 'decisa_con', f.decisa_con, 'chiave', f.chiave_revisione,
    'larghezza', f.larghezza, 'altezza', f.altezza, 'latitudine', f.latitudine, 'longitudine', f.longitudine,
    'gps_precisione', f.gps_precisione, 'direzione', f.direzione, 'nord', f.nord, 'inclinazione', f.inclinazione,
    'viste', coalesce((select jsonb_agg(jsonb_build_object('soggetto', v.soggetto, 'vista', v.vista, 'origine', v.origine, 'p', v.p)
      order by v.principale desc, v.soggetto) from public.viste v where v.foto = f.id), '[]'::jsonb)
  ) order by c.creato_il, c.id, f.ordine, f.id), '[]'::jsonb)
  from public.foto f join public.contributi c on c.id = f.contributo
  where c.stato in ('ricevuto', 'in_revisione', 'approvato') and not c.solo_verifica and f.ruolo is distinct from 'verifica'
    and not exists (select from public.foto t where t.contributo = c.id and t.caricata_il is null)
$$;

-- Saves the decisions on some photos: `{ foto, metodo, soggetti: [{ soggetto, vista, origine, p }], p: { soggetto: n } }`, the main subject first.
-- What a person chose in the Regia stays, and only learns what the calculation thinks of it.
create function public.registra_decisioni(decisioni jsonb, accolte uuid[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  scheda uuid;
  prima jsonb;
  dopo jsonb;
  decise int := 0;
  cambiate int := 0;
  nuove int;
begin
  for d in select value from jsonb_array_elements(decisioni) loop
    -- The list was read a while ago: a contribution may have been rejected or removed in the meantime.
    select c.id into scheda from public.foto f join public.contributi c on c.id = f.contributo
      where f.id = (d ->> 'foto')::uuid and c.stato in ('ricevuto', 'in_revisione', 'approvato') and not c.solo_verifica
        and f.ruolo is distinct from 'verifica' and f.caricata_il is not null for update of c;
    if not found then continue; end if;
    select jsonb_object_agg(v.soggetto, v.vista) into prima from public.viste v where v.foto = (d ->> 'foto')::uuid;

    delete from public.viste v where v.foto = (d ->> 'foto')::uuid and v.origine <> 'persona';
    update public.viste v set p = (d -> 'p' ->> v.soggetto)::real where v.foto = (d ->> 'foto')::uuid;
    insert into public.viste (foto, soggetto, vista, origine, p)
      select (d ->> 'foto')::uuid, s.voce ->> 'soggetto', s.voce ->> 'vista',
        case when s.voce ->> 'origine' = 'revisione' then 'revisione' else 'calcolo' end, (s.voce ->> 'p')::real
      from jsonb_array_elements(d -> 'soggetti') as s (voce)
      on conflict (foto, soggetto) do nothing;
    update public.viste v set principale = true where v.foto = (d ->> 'foto')::uuid and v.soggetto = (
      select s.voce ->> 'soggetto' from jsonb_array_elements(d -> 'soggetti') with ordinality as s (voce, ordine)
        join public.viste w on w.foto = (d ->> 'foto')::uuid and w.soggetto = s.voce ->> 'soggetto'
      where w.vista <> 'assente' order by s.ordine limit 1
    ) and not exists (select from public.viste w where w.foto = (d ->> 'foto')::uuid and w.principale);
    update public.foto set decisa_con = d ->> 'metodo' where id = (d ->> 'foto')::uuid;

    select jsonb_object_agg(v.soggetto, v.vista) into dopo from public.viste v where v.foto = (d ->> 'foto')::uuid;
    decise := decise + 1;
    cambiate := cambiate + (prima is distinct from dopo)::int;
    -- The subject of the series is the one most of its photos are about.
    update public.contributi c set soggetto_catalogo = (
      select v.soggetto from public.viste v join public.foto f on f.id = v.foto
      where f.contributo = scheda and v.principale group by v.soggetto order by count(*) desc, v.soggetto limit 1
    ) where c.id = scheda and not exists (
      select from public.viste v join public.foto f on f.id = v.foto where f.contributo = scheda and v.origine = 'persona');
  end loop;
  update public.contributi c set stato = 'approvato' where c.id = any (accolte) and c.stato = 'ricevuto' and not c.solo_verifica
    and not exists (select from public.foto f where f.contributo = c.id and f.caricata_il is null);
  get diagnostics nuove = row_count;
  return jsonb_build_object('decise', decise, 'cambiate', cambiate, 'accolte', nuove);
end $$;
revoke all on function public.scatti_da_decidere, public.registra_decisioni from public, anon, authenticated, service_role;
grant execute on function public.scatti_da_decidere, public.registra_decisioni to service_role;
-- The role of `supabase db query --read-only`, which already reads every table.
do $$ begin
  if exists (select from pg_roles where rolname = 'supabase_read_only_user') then
    grant execute on function public.scatti_da_decidere to supabase_read_only_user;
  end if;
end $$;

-- The choice of a person. Only what it changes becomes «persona»: the rest stays open to better calculations.
create or replace function public.approva_catalogo(scheda uuid, soggetto text, viste jsonb,
  atteso public.stato_contributo, recupera boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  revisore constant uuid := auth.uid();
  c public.contributi;
  attese jsonb;
  prima jsonb;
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
        select count(*) > 24 or count(distinct p.voce ->> 'soggetto') < count(*) or bool_or(p.voce <> jsonb_build_object(
          'soggetto', coalesce(p.voce ->> 'soggetto', ''), 'vista', coalesce(p.voce ->> 'vista', '')))
        from jsonb_array_elements(e.value) as p (voce))
      else true end) then
    raise exception 'Controlla le viste della serie' using errcode = '22023';
  end if;
  select jsonb_object_agg(r.foto, r.righe) into prima from (
    select v.foto, jsonb_object_agg(v.soggetto, jsonb_build_object('vista', v.vista, 'origine', v.origine, 'p', v.p)) as righe
    from public.viste v join public.foto f on f.id = v.foto where f.contributo = scheda group by v.foto) r;
  delete from public.viste v using public.foto f where f.id = v.foto and f.contributo = scheda;
  -- A plain string is the earlier form: one view of the subject of the series.
  insert into public.viste (foto, soggetto, vista, origine, p, principale)
    select e.key::uuid, p.voce ->> 'soggetto', p.voce ->> 'vista', case
        when recupera then 'calcolo'
        when p.voce ->> 'vista' = prima -> e.key -> (p.voce ->> 'soggetto') ->> 'vista' then prima -> e.key -> (p.voce ->> 'soggetto') ->> 'origine'
        else 'persona' end,
      (prima -> e.key -> (p.voce ->> 'soggetto') ->> 'p')::real,
      coalesce(p.ordine = min(p.ordine) filter (where p.voce ->> 'vista' <> 'assente') over (partition by e.key), false)
    from jsonb_each(viste) e, jsonb_array_elements(case
      when jsonb_typeof(e.value) = 'array' then e.value
      when soggetto is null then '[]'
      else jsonb_build_array(jsonb_build_object('soggetto', soggetto, 'vista', e.value))
    end) with ordinality as p (voce, ordine);
  update public.contributi set soggetto_catalogo = soggetto where id = scheda;
  return public.cambia_stato_revisione(revisore, scheda, 'approvato');
end $$;

create or replace function public.viste_raccolta() returns jsonb
language sql stable security definer set search_path = '' as $$
  with conteggi as (
    select v.soggetto, v.vista, count(*) as tutte, count(*) filter (where v.principale) as principali
    from public.viste v join public.foto f on f.id = v.foto join public.contributi c on c.id = f.contributo
    where v.vista <> 'assente' and c.stato = 'approvato' and not c.solo_verifica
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

-- The views are no longer its business: every photo goes through registra_decisioni.
create or replace function public.registra_usi(voci jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  voce jsonb;
  scheda public.contributi;
  da_avvisare jsonb := '[]';
  sconosciuti jsonb := '[]';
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

    if exists (select from auth.users u where u.id = scheda.autore and u.email <> '')
      and not exists (select from public.profili p where p.id = scheda.autore and not p.avvisi)
      and not exists (select from public.avvisi a where a.contributo = scheda.id and (a.stato <> 'non_riuscito' or a.tentativi >= 20)) then
      da_avvisare := da_avvisare || jsonb_build_object('contributo', scheda.id, 'codice', scheda.codice,
        'foto', (select count(*) from public.foto f where f.contributo = scheda.id and f.caricata_il is not null));
    end if;
  end loop;
  return jsonb_build_object('avvisi', da_avvisare, 'sconosciuti', sconosciuti);
end $$;
