-- ভিজিট লগ। update-v3.sql এর পরে চালান।
create table if not exists visits(
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id),
  visited_on date not null default current_date,
  note text,
  created_at timestamptz default now());
create index if not exists visits_shop_idx on visits(shop_id);
create index if not exists visits_day_idx on visits(visited_on);
alter table visits enable row level security;
create policy "visits read" on visits for select to authenticated using (true);
create policy "visits add" on visits for insert to authenticated with check (user_id = auth.uid());
create policy "visits del" on visits for delete to authenticated using (user_id = auth.uid() or is_admin());

-- ভিজিট যোগ হলে দোকানের "সর্বশেষ ভিজিট" নিজে থেকে আপডেট
create or replace function sync_last_visit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update shops set last_visit = greatest(coalesce(last_visit, new.visited_on), new.visited_on) where id = new.shop_id;
  return new;
end $$;
drop trigger if exists visits_sync on visits;
create trigger visits_sync after insert on visits for each row execute function sync_last_visit();

-- পুরনো "সর্বশেষ ভিজিট" থেকে প্রথম লগ (শুধু একবার চালান)
insert into visits(shop_id, user_id, visited_on, note)
  select id, created_by, last_visit, visit_note from shops where last_visit is not null and created_by is not null;
