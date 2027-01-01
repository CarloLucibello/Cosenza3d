-- Only the reviewer can assign a public map key. Never expose the submitted reference or building.
alter table public.contributi add column soggetto_catalogo text check (soggetto_catalogo is null or (
  soggetto_catalogo ~ '^(edificio-[a-z0-9_-]+(:[0-9]+)?|settore-[a-z][0-9]+|[a-z0-9-]+_[a-z0-9_-]+)$'
  and char_length(soggetto_catalogo) <= 140 and not solo_verifica
));
alter table public.foto add column vista_catalogo text check (vista_catalogo is null or (
  vista_catalogo in ('frontale', 'scorcio', 'dettaglio', 'alto', 'incerta')
  and ruolo is distinct from 'verifica' and caricata_il is not null
));

create function public.approva_catalogo(scheda uuid, soggetto text, viste jsonb,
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
  if c.stato is distinct from atteso then return null; end if;
  if recupera and (c.stato <> 'approvato' or exists (
    select from public.foto where contributo = scheda and vista_catalogo is not null
  )) then return null; end if;

  select jsonb_object_agg(f.id, true) into attese from public.foto f
    where f.contributo = scheda and f.ruolo is distinct from 'verifica';
  if attese is null or jsonb_typeof(viste) is distinct from 'object' or
    (select jsonb_object_agg(key, true) from jsonb_each(viste)) is distinct from attese or
    exists (select from jsonb_each(viste) where jsonb_typeof(value) <> 'string') then
    raise exception 'Controlla le viste della serie' using errcode = '22023';
  end if;
  update public.foto f set vista_catalogo = viste ->> f.id::text
    where f.contributo = scheda and f.ruolo is distinct from 'verifica';
  update public.contributi set soggetto_catalogo = soggetto where id = scheda;
  return public.cambia_stato_revisione(revisore, scheda, 'approvato');
end $$;
revoke all on function public.approva_catalogo from public, anon, authenticated, service_role;
grant execute on function public.approva_catalogo to authenticated;

-- One public aggregate. Unapproval, deletion and corrections take effect on the next read.
create function public.catalogo_raccolta() returns jsonb
language sql stable security definer set search_path = '' as $$
  with conteggi as (
    select c.soggetto_catalogo as soggetto, f.vista_catalogo as vista, count(*) as numero
    from public.contributi c join public.foto f on f.contributo = c.id
    where c.stato = 'approvato' and not c.solo_verifica and c.soggetto_catalogo is not null
      and f.ruolo is distinct from 'verifica' and f.caricata_il is not null and f.vista_catalogo is not null
    group by 1, 2
  )
  select coalesce(jsonb_object_agg(soggetto, viste), '{}'::jsonb) from (
    select soggetto, jsonb_object_agg(vista, numero) as viste from conteggi group by soggetto
  ) per_soggetto
$$;
revoke all on function public.catalogo_raccolta from public, anon, authenticated, service_role;
grant execute on function public.catalogo_raccolta to anon, authenticated, service_role;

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
        'soggetto', p.soggetto_catalogo,
        'viste', (select jsonb_object_agg(f.id, f.vista_catalogo) from public.foto f
          where f.contributo = p.id and f.vista_catalogo is not null),
        'riservate', coalesce((select jsonb_agg(f.id) from public.foto f
          where f.contributo = p.id and f.ruolo = 'verifica' and f.caricata_il is not null
            and not exists (select from public.foto t where t.contributo = p.id and t.caricata_il is null)), '[]'::jsonb),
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

create or replace function public.copertura_raccolta() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(riferimento, totale), '{}'::jsonb)
  from (
    select c.riferimento, count(*) as totale
    from public.foto f join public.contributi c on c.id = f.contributo
    where c.stato = 'approvato' and f.caricata_il is not null and c.riferimento is not null and not c.solo_verifica
      and f.ruolo is distinct from 'verifica'
    group by c.riferimento
  ) conteggi
$$;
