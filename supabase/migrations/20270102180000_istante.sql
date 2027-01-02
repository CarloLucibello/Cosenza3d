-- The time of each shot, for whoever works out where it was taken from the ones before and after it.
create or replace function public.scatti_da_decidere() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    -- The first contributions did not number their photos.
    'foto', f.id, 'ordine', coalesce(f.ordine, 1 + (select count(*) from public.foto t where t.contributo = c.id and (t.creato_il, t.id) < (f.creato_il, f.id))), 'contributo', c.id, 'codice', c.codice, 'stato', c.stato, 'modo', c.modo,
    'edificio', c.edificio, 'riferimento', c.riferimento, 'decisa_con', f.decisa_con, 'chiave', f.chiave_revisione,
    'larghezza', f.larghezza, 'altezza', f.altezza, 'latitudine', f.latitudine, 'longitudine', f.longitudine,
    'istante', f.istante, 'gps_precisione', f.gps_precisione, 'direzione', f.direzione, 'nord', f.nord, 'inclinazione', f.inclinazione,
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
          'istante', f.istante, 'gps_precisione', f.gps_precisione, 'direzione', f.direzione, 'nord', f.nord, 'inclinazione', f.inclinazione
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
