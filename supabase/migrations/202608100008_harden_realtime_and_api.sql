alter table public.notes
  add column deleted_at timestamptz;

revoke delete on table public.notes from authenticated;

drop policy "note authors can delete notes" on public.notes;
drop policy "board members can update notes" on public.notes;

create policy "board members can update active notes"
on public.notes
for update
to authenticated
using (
  deleted_at is null
  and public.is_board_member(board_id)
)
with check (
  deleted_at is null
  and public.is_board_member(board_id)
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

  if old.deleted_at is not null
    or new.id is distinct from old.id
    or new.board_id is distinct from old.board_id
    or new.author_id is distinct from old.author_id
    or new.created_at is distinct from old.created_at
    or new.deleted_at is distinct from old.deleted_at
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

create or replace function public.delete_note(
  target_note_id uuid,
  expected_note_version integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected_rows integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required'
      using errcode = '42501';
  end if;

  update public.notes
  set
    text = '',
    x = 0,
    y = 0,
    color = 'yellow',
    version = version + 1,
    deleted_at = now()
  where id = target_note_id
    and version = expected_note_version
    and deleted_at is null
    and author_id = auth.uid()
    and public.is_board_member(board_id);

  get diagnostics affected_rows = row_count;
  return affected_rows = 1;
end;
$$;

revoke all on function public.delete_note(uuid, integer) from public;
grant execute on function public.delete_note(uuid, integer) to authenticated;

create table public.api_rate_limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null,
  window_started_at timestamptz not null,
  request_count integer not null,
  primary key (user_id, bucket),
  constraint api_rate_limits_bucket_check
    check (char_length(bucket) between 1 and 80),
  constraint api_rate_limits_request_count_check
    check (request_count > 0)
);

alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from anon, authenticated;
grant all on table public.api_rate_limits to service_role;

create or replace function public.consume_api_rate_limit(
  rate_bucket text,
  max_requests integer,
  window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  acting_user_id uuid := auth.uid();
  allowed boolean;
begin
  if acting_user_id is null then
    raise exception 'Authentication is required'
      using errcode = '42501';
  end if;

  if rate_bucket is null
    or char_length(rate_bucket) not between 1 and 80
    or max_requests not between 1 and 1000
    or window_seconds not between 1 and 86400
  then
    raise exception 'Invalid rate limit configuration'
      using errcode = '22023';
  end if;

  insert into public.api_rate_limits (
    user_id,
    bucket,
    window_started_at,
    request_count
  )
  values (acting_user_id, rate_bucket, now(), 1)
  on conflict (user_id, bucket) do update
  set
    window_started_at = case
      when public.api_rate_limits.window_started_at
        <= now() - make_interval(secs => window_seconds)
      then now()
      else public.api_rate_limits.window_started_at
    end,
    request_count = case
      when public.api_rate_limits.window_started_at
        <= now() - make_interval(secs => window_seconds)
      then 1
      else public.api_rate_limits.request_count + 1
    end
  returning request_count <= max_requests into allowed;

  return allowed;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer)
from public;
grant execute on function public.consume_api_rate_limit(text, integer, integer)
to authenticated;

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

  if not public.consume_api_rate_limit('create_board', 20, 60) then
    raise exception 'Board creation rate limit exceeded'
      using errcode = 'P0003';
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

  if not public.consume_api_rate_limit('invite_board_member', 30, 60) then
    raise exception 'Board invitation rate limit exceeded'
      using errcode = 'P0003';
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
    return;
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

create or replace function public.is_board_member_realtime_topic(
  target_topic text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when target_topic ~
      '^board:[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}:member:[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    then public.is_board_member(split_part(target_topic, ':', 2)::uuid)
    else false
  end;
$$;

create or replace function public.can_send_board_realtime_topic(
  target_topic text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_board_member_realtime_topic(target_topic)
    and split_part(target_topic, ':', 4)::uuid = auth.uid();
$$;

revoke all on function public.is_board_member_realtime_topic(text) from public;
revoke all on function public.can_send_board_realtime_topic(text) from public;
grant execute on function public.is_board_member_realtime_topic(text)
to authenticated, service_role;
grant execute on function public.can_send_board_realtime_topic(text)
to authenticated, service_role;

drop policy "board members can receive realtime messages"
on realtime.messages;
drop policy "board members can send realtime messages"
on realtime.messages;

create policy "board members can receive member realtime messages"
on realtime.messages
for select
to authenticated
using (
  realtime.messages.extension in ('broadcast', 'presence')
  and public.is_board_member_realtime_topic((select realtime.topic()))
);

create policy "members can send only as their realtime identity"
on realtime.messages
for insert
to authenticated
with check (
  realtime.messages.extension in ('broadcast', 'presence')
  and public.can_send_board_realtime_topic((select realtime.topic()))
);

alter publication supabase_realtime set (publish = 'insert, update');

alter table public.notes replica identity default;

comment on column public.notes.deleted_at is
'Soft-delete marker replicated as a board-filterable UPDATE.';

comment on function public.delete_note(uuid, integer) is
'Soft-deletes an author-owned note with optimistic version checking.';

comment on function public.consume_api_rate_limit(text, integer, integer) is
'Atomically enforces a fixed-window API limit for the authenticated user.';

comment on function public.is_board_member_realtime_topic(text) is
'Authorizes reads from board:{board}:member:{sender} topics for board members.';

comment on function public.can_send_board_realtime_topic(text) is
'Binds Realtime Broadcast and Presence writes to the authenticated sender topic.';
