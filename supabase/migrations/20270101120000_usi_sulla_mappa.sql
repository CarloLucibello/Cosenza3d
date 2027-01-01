-- A contribution used in the game also enters the public map, with the subject and views given in the list.
create or replace function public.registra_usi(voci jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  voce jsonb;
  scheda public.contributi;
  soggetto text;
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

    soggetto := scheda.soggetto_catalogo;
    -- The Regia has the last word: once a view is chosen there, the list no longer counts.
    if not exists (select from public.foto f where f.contributo = scheda.id and f.vista_catalogo <> 'incerta') then
      -- A submitted reference may be anything: one the map cannot hold must not stop the other contributions.
      select s.chiave into soggetto
        from unnest(array[voce #>> '{mappa,soggetto}', scheda.soggetto_catalogo, 'edificio-' || scheda.edificio, scheda.riferimento])
          with ordinality as s (chiave, ordine)
        where s.chiave ~ '^(edificio-[a-z0-9_-]+(:[0-9]+)?|settore-[a-z][0-9]+|[a-z0-9-]+_[a-z0-9_-]+)$' and char_length(s.chiave) <= 140
        order by s.ordine limit 1;
      update public.contributi c set soggetto_catalogo = soggetto
        where c.id = scheda.id and c.soggetto_catalogo is distinct from soggetto;
      update public.foto f set vista_catalogo = v.vista
        from (
          select d.id, coalesce((
            select e.key from jsonb_each(voce #> '{mappa,viste}') e where e.value @> to_jsonb(d.ordine) limit 1
          ), 'incerta') as vista
          from public.foto d
          where d.contributo = scheda.id and d.caricata_il is not null and d.ruolo is distinct from 'verifica'
        ) v
        where f.id = v.id and f.vista_catalogo is distinct from v.vista;
    end if;
    if soggetto is null and exists (select from public.foto f where f.contributo = scheda.id and f.vista_catalogo is not null) then
      senza_mappa := senza_mappa || jsonb_build_array(scheda.codice);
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
