create table public.pantry_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, name)
);

alter table public.pantry_items enable row level security;

create policy "users own their pantry items"
  on public.pantry_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
