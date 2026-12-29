-- One email to the author when a contribution enters the game.
alter table public.profili add column avvisi boolean not null default true;
grant insert (avvisi), update (avvisi) on public.profili to authenticated;
comment on column public.profili.avvisi is 'Falso: non vuole email quando un contributo entra nel gioco';

create type public.stato_avviso as enum ('in_invio', 'inviato', 'non_riuscito');
create table public.avvisi (
  contributo uuid primary key references public.contributi on delete cascade,
  stato public.stato_avviso not null default 'in_invio',
  tentativi integer not null default 1,
  aggiornato_il timestamptz not null default now()
);
comment on column public.avvisi.stato is 'in_invio non riparte da solo: l’email potrebbe essere già arrivata';

alter table public.avvisi enable row level security;
revoke all on public.avvisi from public, anon, authenticated, service_role;
grant select on public.avvisi to service_role;

-- Records where the photos are used and returns the authors still to be told. Repeating it changes nothing.
create function public.registra_usi(voci jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  voce jsonb;
  scheda public.contributi;
  da_avvisare jsonb := '[]';
  sconosciuti jsonb := '[]';
begin
  for voce in select value from jsonb_array_elements(voci) loop
    select * into scheda from public.contributi c
      where c.codice = voce ->> 'codice' and c.stato not in ('in_attesa', 'respinto') for update;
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

-- Only one caller gets the address: a second one finds the row taken and receives null.
create function public.prendi_avviso(contributo uuid) returns jsonb
language sql security definer set search_path = '' as $$
  with preso as (
    insert into public.avvisi as a (contributo) values (prendi_avviso.contributo)
    on conflict on constraint avvisi_pkey do update set stato = 'in_invio', tentativi = a.tentativi + 1, aggiornato_il = now()
      where a.stato = 'non_riuscito'
    returning a.contributo
  )
  select jsonb_build_object('email', u.email, 'nome', p.nome)
  from preso join public.contributi c on c.id = preso.contributo
    join auth.users u on u.id = c.autore left join public.profili p on p.id = c.autore
$$;

create function public.chiudi_avviso(contributo uuid, riuscito boolean) returns void
language sql security definer set search_path = '' as $$
  update public.avvisi a set stato = case when riuscito then 'inviato' else 'non_riuscito' end::public.stato_avviso, aggiornato_il = now()
  where a.contributo = chiudi_avviso.contributo and a.stato = 'in_invio'
$$;

revoke all on function public.registra_usi, public.prendi_avviso, public.chiudi_avviso from public, anon, authenticated;
grant execute on function public.registra_usi, public.prendi_avviso, public.chiudi_avviso to service_role;
