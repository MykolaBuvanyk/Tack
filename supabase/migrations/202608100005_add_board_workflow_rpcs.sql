create or replace function public.create_board(board_title text)
returns public.boards
language plpgsql
security definer
set search_path = ''
as $$
declare
  acting_user_id uuid := auth.uid();
  normalized_title text := btrim(board_title);
  created_board public.boards;
begin
  if acting_user_id is null then
    raise exception 'Authentication is required'
      using errcode = '42501';
  end if;

  if normalized_title is null
    or char_length(normalized_title) not between 1 and 120
  then
    raise exception 'Board title must contain between 1 and 120 characters'
      using errcode = '23514';
  end if;

  insert into public.boards (owner_id, title)
  values (acting_user_id, normalized_title)
  returning * into created_board;

  insert into public.board_members (board_id, user_id, role)
  values (created_board.id, acting_user_id, 'owner');

  return created_board;
end;
$$;

create or replace function public.invite_board_member(
  target_board_id uuid,
  target_email text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  acting_user_id uuid := auth.uid();
  invited_user_id uuid;
begin
  if acting_user_id is null then
    raise exception 'Authentication is required'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.boards as board
    where board.id = target_board_id
      and board.owner_id = acting_user_id
  ) then
    raise exception 'Only the board owner can invite members'
      using errcode = '42501';
  end if;

  if target_email is null or char_length(btrim(target_email)) = 0 then
    raise exception 'Invite email is required'
      using errcode = '23514';
  end if;

  select auth_user.id
  into invited_user_id
  from auth.users as auth_user
  where lower(auth_user.email) = lower(btrim(target_email))
  limit 1;

  if invited_user_id is null then
    raise exception 'User was not found'
      using errcode = 'P0002';
  end if;

  if invited_user_id = acting_user_id then
    raise exception 'The board owner is already a member'
      using errcode = '23514';
  end if;

  insert into public.board_members (board_id, user_id, role)
  values (target_board_id, invited_user_id, 'editor')
  on conflict (board_id, user_id) do nothing;
end;
$$;

revoke all on function public.create_board(text) from public;
revoke all on function public.invite_board_member(uuid, text) from public;

grant execute on function public.create_board(text) to authenticated, service_role;
grant execute on function public.invite_board_member(uuid, text) to authenticated, service_role;

comment on function public.create_board(text)
is 'Atomically creates a board and its owner membership for the authenticated user.';

comment on function public.invite_board_member(uuid, text)
is 'Allows a board owner to add an existing auth user as an editor.';
