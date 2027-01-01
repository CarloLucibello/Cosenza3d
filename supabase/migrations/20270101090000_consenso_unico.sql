create table public.accettazioni (
  utente uuid not null default auth.uid() references auth.users on delete cascade,
  versione text not null references public.testi_consenso,
  accettata_il timestamptz not null default now(),
  primary key (utente, versione)
);
comment on table public.accettazioni is 'Condizioni accettate «per questo invio e per i prossimi». Quelle di ogni serie restano in foto.consenso';

alter table public.accettazioni enable row level security;
revoke all on public.accettazioni from public, anon, authenticated, service_role;
grant select, insert (versione) on public.accettazioni to authenticated;
grant select on public.accettazioni to service_role;

create policy "Leggi le condizioni che hai accettato" on public.accettazioni
  for select to authenticated using (utente = (select auth.uid()));
create policy "Accetta le condizioni" on public.accettazioni
  for insert to authenticated with check (utente = (select auth.uid()));
