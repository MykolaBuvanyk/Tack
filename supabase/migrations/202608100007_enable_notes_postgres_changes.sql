do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notes'
  ) then
    alter publication supabase_realtime add table public.notes;
  end if;
end;
$$;

alter table public.notes replica identity full;

comment on table public.notes is
'Durable sticky notes replicated through Postgres Changes; cursor and drag previews are never stored here.';
