create function public.viste_della_serie(scheda uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_object_agg(r.foto, r.soggetti) from (
    select v.foto, jsonb_agg(jsonb_build_object('soggetto', v.soggetto, 'vista', v.vista, 'origine', v.origine)
      order by v.principale desc, v.soggetto) as soggetti
    from public.viste v join public.foto f on f.id = v.foto where f.contributo = scheda group by v.foto
  ) r
$$;
revoke all on function public.viste_della_serie from public, anon, authenticated, service_role;

-- The workflow and both catalog RPCs take the same contribution lock before writing its views.
create function public.approva_catalogo_atteso(scheda uuid, soggetto text, viste jsonb,
  atteso public.stato_contributo, precedenti jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  revisore constant uuid := auth.uid();
  c public.contributi;
  risultato jsonb;
begin
  if not exists (select from public.revisori r where r.utente = revisore) then
    raise exception 'Revisore richiesto' using errcode = '42501';
  end if;
  select * into c from public.contributi where id = scheda for update;
  if not found or c.stato is distinct from atteso or
    precedenti is distinct from jsonb_build_object('soggetto', c.soggetto_catalogo, 'viste', public.viste_della_serie(scheda)) then
    return null;
  end if;
  if viste is null then
    return public.cambia_stato_revisione(revisore, scheda, 'approvato');
  end if;
  risultato := public.approva_catalogo(scheda, soggetto, viste, atteso);
  return risultato || jsonb_build_object('viste', public.viste_della_serie(scheda));
end $$;
revoke all on function public.approva_catalogo_atteso from public, anon, authenticated, service_role;
grant execute on function public.approva_catalogo_atteso to authenticated;

-- An unrelated correction keeps its own view, while a series subject must still have a supporting photo.
create or replace function public.registra_decisioni(decisioni jsonb, accolte uuid[] default '{}') returns jsonb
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
      where f.contributo = scheda and v.vista <> 'assente'
      group by v.soggetto order by count(*) filter (where v.principale) desc, v.soggetto limit 1
    ) where c.id = scheda and not exists (
      select from public.viste v join public.foto f on f.id = v.foto
      where f.contributo = scheda and v.soggetto = c.soggetto_catalogo and v.origine = 'persona' and v.vista <> 'assente'
    );
  end loop;
  update public.contributi c set stato = 'approvato' where c.id = any (accolte) and c.stato = 'ricevuto' and not c.solo_verifica
    and not exists (select from public.foto f where f.contributo = c.id and f.caricata_il is null);
  get diagnostics nuove = row_count;
  return jsonb_build_object('decise', decise, 'cambiate', cambiate, 'accolte', nuove);
end $$;
