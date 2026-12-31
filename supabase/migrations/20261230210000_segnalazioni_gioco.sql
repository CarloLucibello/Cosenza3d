alter table public.contributi add column cattura bytea check (
  cattura is null or (
    tipo = 'tecnico' and autore is null and descrizione is not null and vista is not null
    and octet_length(cattura) between 4 and 240000 and substring(cattura from 1 for 3) = '\xffd8ff'::bytea
  )
);

create function public.registra_segnalazione(dati jsonb, jpeg text, mittente text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  nuovo constant uuid := dati ->> 'id';
  registrata jsonb;
begin
  -- A retry can reach the service from a different network.
  perform pg_advisory_xact_lock(hashtextextended('segnalazione:' || nuovo::text, 0));
  if exists (select from public.contributi c where c.id = nuovo) then
    return (select jsonb_build_object('codice', c.codice, 'stato', c.stato)
      from public.contributi c where c.id = nuovo and c.cattura is not null);
  end if;

  registrata := public.registra_contributo(jsonb_build_object(
    'id', nuovo, 'tipo', 'tecnico', 'descrizione', dati ->> 'descrizione',
    'luogo', dati ->> 'luogo', 'vista', dati -> 'vista', 'a_piedi', dati -> 'a_piedi'
  ), null, mittente);
  if registrata is null or registrata ? 'errore' then return registrata; end if;

  update public.contributi c set cattura = decode(jpeg, 'base64') where c.id = nuovo;
  return registrata - 'foto';
end $$;

create function public.cattura_da_revisionare(revisore uuid, scheda uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('jpeg', (
    select encode(c.cattura, 'base64') from public.contributi c where c.id = scheda
  ))
  where exists (select from public.revisori r where r.utente = revisore)
$$;

revoke all on function public.registra_segnalazione, public.cattura_da_revisionare from public, anon, authenticated;
grant execute on function public.registra_segnalazione, public.cattura_da_revisionare to service_role;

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
        'viste', (select jsonb_object_agg(f.id, f.vista_catalogo) from public.foto f
          where f.contributo = p.id and f.vista_catalogo is not null),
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
