-- Run once in the Supabase SQL Editor.
create table if not exists public.life_os (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.life_os enable row level security;
revoke all on public.life_os from anon;
grant select, insert, update, delete on public.life_os to authenticated;
drop policy if exists "Owner only" on public.life_os;
create policy "Owner only" on public.life_os for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
