create or replace function public.is_board_member(target_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.board_members as member
    where member.board_id = target_board_id
      and member.user_id = auth.uid()
  );
$$;

create or replace function public.is_board_owner(target_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.boards as board
    where board.id = target_board_id
      and board.owner_id = auth.uid()
  );
$$;

revoke all on function public.is_board_member(uuid) from public;
revoke all on function public.is_board_owner(uuid) from public;
grant execute on function public.is_board_member(uuid) to authenticated, service_role;
grant execute on function public.is_board_owner(uuid) to authenticated, service_role;

revoke all on table public.boards from anon, authenticated;
revoke all on table public.board_members from anon, authenticated;
revoke all on table public.notes from anon, authenticated;

grant select on table public.boards to authenticated;
grant update (title) on table public.boards to authenticated;
grant delete on table public.boards to authenticated;

grant select, insert, delete on table public.board_members to authenticated;

grant select, insert, update, delete on table public.notes to authenticated;

grant all on table public.boards to service_role;
grant all on table public.board_members to service_role;
grant all on table public.notes to service_role;

create policy "board members can read boards"
on public.boards
for select
to authenticated
using (public.is_board_member(id));

create policy "board owners can update boards"
on public.boards
for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy "board owners can delete boards"
on public.boards
for delete
to authenticated
using (owner_id = auth.uid());

create policy "board members can read membership"
on public.board_members
for select
to authenticated
using (public.is_board_member(board_id));

create policy "board owners can add editors"
on public.board_members
for insert
to authenticated
with check (
  public.is_board_owner(board_id)
  and role = 'editor'
);

create policy "board owners can remove editors"
on public.board_members
for delete
to authenticated
using (
  public.is_board_owner(board_id)
  and role = 'editor'
);

create policy "board members can read notes"
on public.notes
for select
to authenticated
using (public.is_board_member(board_id));

create policy "board members can create their own notes"
on public.notes
for insert
to authenticated
with check (
  public.is_board_member(board_id)
  and author_id = auth.uid()
  and version = 0
);

create policy "board members can update notes"
on public.notes
for update
to authenticated
using (public.is_board_member(board_id))
with check (public.is_board_member(board_id));

create policy "note authors can delete notes"
on public.notes
for delete
to authenticated
using (
  public.is_board_member(board_id)
  and author_id = auth.uid()
);

create or replace function public.enforce_note_update_permissions()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  acting_user_id uuid := auth.uid();
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin')
    or auth.role() = 'service_role'
  then
    return new;
  end if;

  if acting_user_id is null then
    raise exception 'An authenticated user is required to update a note'
      using errcode = '42501';
  end if;

  if new.id is distinct from old.id
    or new.board_id is distinct from old.board_id
    or new.author_id is distinct from old.author_id
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Immutable note fields cannot be changed'
      using errcode = '42501';
  end if;

  if new.version is distinct from old.version + 1 then
    raise exception 'A note update must increment version by exactly one'
      using errcode = '40001';
  end if;

  if old.author_id <> acting_user_id
    and (
      new.text is distinct from old.text
      or new.color is distinct from old.color
    )
  then
    raise exception 'Only the note author can change its content or color'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_note_update_permissions() from public;

create trigger notes_enforce_update_permissions
before update on public.notes
for each row
execute function public.enforce_note_update_permissions();

comment on function public.is_board_member(uuid)
is 'Checks membership without recursively evaluating board_members RLS.';

comment on function public.is_board_owner(uuid)
is 'Checks board ownership without recursively evaluating boards RLS.';

comment on function public.enforce_note_update_permissions()
is 'Preserves note ownership and LWW versioning while allowing members to move notes.';
