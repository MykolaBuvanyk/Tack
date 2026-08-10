create table public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);

create table public.board_members (
  board_id uuid not null references public.boards (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null,
  primary key (board_id, user_id)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  text text not null default '',
  x integer not null,
  y integer not null,
  color text not null default 'yellow',
  version integer not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

comment on table public.boards is 'Collaborative boards owned by authenticated users.';
comment on table public.board_members is 'Membership and board-level roles.';
comment on table public.notes is 'Durable sticky notes; realtime cursor and drag state never belongs here.';

alter table public.boards enable row level security;
alter table public.board_members enable row level security;
alter table public.notes enable row level security;
