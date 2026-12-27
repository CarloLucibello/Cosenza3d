create function public.copertura_raccolta() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(riferimento, totale), '{}'::jsonb)
  from (
    select c.riferimento, count(*) as totale
    from public.foto f join public.contributi c on c.id = f.contributo
    where c.stato = 'approvato' and f.caricata_il is not null and c.riferimento is not null
    group by c.riferimento
  ) conteggi
$$;

revoke all on function public.copertura_raccolta from public, anon, authenticated;
grant execute on function public.copertura_raccolta to service_role;
