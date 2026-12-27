create table public.invii_ospiti (
  id bigint generated always as identity primary key,
  mittente text not null,
  creato_il timestamptz not null default now()
);
create index on public.invii_ospiti (mittente, creato_il);
create index on public.invii_ospiti (creato_il);
comment on column public.invii_ospiti.mittente is 'Impronta con chiave della rete di provenienza, conservata per un giorno';

alter table public.invii_ospiti enable row level security;
revoke all on public.invii_ospiti from anon, authenticated;
grant select, insert, delete on public.invii_ospiti to service_role;

create function public.contributo_inviato(contributo uuid, autore uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('codice', c.codice, 'stato', c.stato, 'foto', to_jsonb(f))
  from public.contributi c left join public.foto f on f.contributo = c.id
  where c.id = contributo_inviato.contributo and c.autore is not distinct from contributo_inviato.autore
  limit 1
$$;

-- The browser chooses the id, so sending the same report again returns the first one.
create function public.registra_contributo(dati jsonb, autore uuid, mittente text) returns jsonb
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

create function public.conferma_foto(contributo uuid, autore uuid) returns jsonb
language sql set search_path = '' as $$
  update public.foto f set caricata_il = now()
    where f.contributo = conferma_foto.contributo and f.autore = conferma_foto.autore and f.caricata_il is null;
  update public.contributi c set stato = 'ricevuto'
    where c.id = conferma_foto.contributo and c.autore = conferma_foto.autore and c.stato = 'in_attesa';
  select public.contributo_inviato(conferma_foto.contributo, conferma_foto.autore);
$$;

create function public.pulisci_contributi() returns void
language sql set search_path = '' as $$
  delete from public.invii_ospiti where creato_il < now() - interval '1 day';
  delete from public.contributi where stato = 'in_attesa' and creato_il < now() - interval '2 days';
$$;

revoke all on function public.contributo_inviato, public.registra_contributo, public.conferma_foto, public.pulisci_contributi
  from public, anon, authenticated;
grant execute on function public.contributo_inviato, public.registra_contributo, public.conferma_foto to service_role;

-- The test database has no pg_cron.
do $$ begin
  if exists (select from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('pulisci-contributi', '17 * * * *', 'select public.pulisci_contributi()');
  end if;
end $$;
