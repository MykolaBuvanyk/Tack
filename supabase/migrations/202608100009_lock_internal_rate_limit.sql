revoke execute on function public.consume_api_rate_limit(text, integer, integer)
from authenticated;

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
      and exists (
        select 1
        from public.board_members as member
        where member.board_id = split_part(target_topic, ':', 2)::uuid
          and member.user_id = split_part(target_topic, ':', 4)::uuid
      )
    else false
  end;
$$;

comment on function public.consume_api_rate_limit(text, integer, integer) is
'Internal fixed-window limiter called only from trusted security-definer RPCs.';
