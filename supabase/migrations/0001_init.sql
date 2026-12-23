-- Initial schema: recipes, ingredients, steps with per-user RLS.

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  url text not null,
  title text not null,
  image_url text,
  servings text,
  source_domain text,
  created_at timestamptz not null default now()
);

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  name text not null,
  quantity numeric,
  unit text,
  original_text text not null,
  position int not null default 0
);

create table public.steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  position int not null default 0,
  text text not null
);

create index ingredients_recipe_id_idx on public.ingredients (recipe_id);
create index ingredients_name_idx on public.ingredients (name);
create index steps_recipe_id_idx on public.steps (recipe_id);
create index recipes_user_id_idx on public.recipes (user_id);

alter table public.recipes enable row level security;
alter table public.ingredients enable row level security;
alter table public.steps enable row level security;

create policy "users own their recipes"
  on public.recipes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "users own ingredients via recipe"
  on public.ingredients for all
  using (
    exists (
      select 1 from public.recipes r
      where r.id = ingredients.recipe_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.recipes r
      where r.id = ingredients.recipe_id and r.user_id = auth.uid()
    )
  );

create policy "users own steps via recipe"
  on public.steps for all
  using (
    exists (
      select 1 from public.recipes r
      where r.id = steps.recipe_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.recipes r
      where r.id = steps.recipe_id and r.user_id = auth.uid()
    )
  );
