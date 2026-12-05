-- দোকানের GPS + পুশ নোটিফিকেশনের সাবস্ক্রিপশন। update-v5.sql এর পরে চালান।
alter table shops add column if not exists lat double precision;
alter table shops add column if not exists lng double precision;

create table if not exists push_subs(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text unique not null,
  sub jsonb not null,
  created_at timestamptz default now());
alter table push_subs enable row level security;
create policy "push own" on push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
