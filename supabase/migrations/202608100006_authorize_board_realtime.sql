create or replace function public.is_board_topic_member(target_topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.board_members as member
    where member.user_id = auth.uid()
      and target_topic = 'board:' || member.board_id::text
  );
$$;

revoke all on function public.is_board_topic_member(text) from public;
grant execute on function public.is_board_topic_member(text)
to authenticated, service_role;

create policy "board members can receive realtime messages"
on realtime.messages
for select
to authenticated
using (
  realtime.messages.extension in ('broadcast', 'presence')
  and public.is_board_topic_member((select realtime.topic()))
);

create policy "board members can send realtime messages"
on realtime.messages
for insert
to authenticated
with check (
  realtime.messages.extension in ('broadcast', 'presence')
  and public.is_board_topic_member((select realtime.topic()))
);

comment on function public.is_board_topic_member(text)
is 'Authorizes private board:{uuid} Realtime topics using board membership.';
