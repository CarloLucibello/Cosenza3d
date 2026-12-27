create table public.revisori (
  utente uuid primary key references auth.users (id) on delete cascade
);

alter table public.revisori enable row level security;
revoke all on public.revisori from public, anon, authenticated, service_role;
grant select on public.revisori to service_role;

create function public.file_da_revisionare(revisore uuid, foto_id uuid, originale boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('chiave', (
    select case when originale then f.chiave_originale else f.chiave_revisione end
    from public.foto f where f.id = foto_id and f.caricata_il is not null
  ))
  where exists (select from public.revisori r where r.utente = revisore)
$$;

revoke all on function public.file_da_revisionare from public, anon, authenticated;
grant execute on function public.file_da_revisionare to service_role;
