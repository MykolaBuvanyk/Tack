alter table public.boards
  add constraint boards_title_length_check
  check (char_length(btrim(title)) between 1 and 120);

alter table public.board_members
  add constraint board_members_role_check
  check (role in ('owner', 'editor'));

alter table public.notes
  add constraint notes_text_length_check
  check (char_length(text) <= 500),
  add constraint notes_x_bounds_check
  check (x between 0 and 10000),
  add constraint notes_y_bounds_check
  check (y between 0 and 10000),
  add constraint notes_color_check
  check (color in ('yellow', 'pink', 'blue', 'green', 'purple')),
  add constraint notes_version_check
  check (version >= 0);

create index boards_owner_id_idx on public.boards (owner_id);
create index board_members_user_id_idx on public.board_members (user_id);
create index notes_board_id_idx on public.notes (board_id);
