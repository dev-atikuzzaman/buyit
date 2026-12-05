-- অর্ডার, বাকি, চেক-ইন, ভিজিটের ছবি, টার্গেট ও র‍্যাংকিং। update-v6.sql এর পরে চালান।
alter table visits add column if not exists lat double precision, add column if not exists lng double precision,
  add column if not exists dist_m integer, add column if not exists verified boolean, add column if not exists photo_url text;

create table if not exists orders(
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id),
  ordered_on date not null default current_date,
  items jsonb not null default '[]', total numeric not null default 0, paid numeric not null default 0,
  note text, created_at timestamptz default now());
create table if not exists payments(
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id),
  amount numeric not null, paid_on date not null default current_date,
  note text, created_at timestamptz default now());
create table if not exists targets(
  user_id uuid references auth.users(id) on delete cascade, month text, visits int, sales numeric,
  primary key (user_id, month));
alter table orders enable row level security;
alter table payments enable row level security;
alter table targets enable row level security;

create policy "orders read" on orders for select to authenticated using (exists (select 1 from shops s where s.id = orders.shop_id));
create policy "orders add" on orders for insert to authenticated with check (user_id = auth.uid());
create policy "orders del" on orders for delete to authenticated using (user_id = auth.uid() or is_admin());
create policy "pay read" on payments for select to authenticated using (exists (select 1 from shops s where s.id = payments.shop_id));
create policy "pay add" on payments for insert to authenticated with check (user_id = auth.uid());
create policy "pay del" on payments for delete to authenticated using (user_id = auth.uid() or is_admin());
create policy "targets read" on targets for select to authenticated using (true);
create policy "targets admin" on targets for all to authenticated using (is_admin()) with check (is_admin());

-- র‍্যাংকিংয়ের জন্য শুধু যোগফল (সবাই দেখতে পায়, কাঁচা ডেটা নয়)
create or replace function staff_stats(m text)
returns table(user_id uuid, visits bigint, verified bigint, sales numeric)
language sql security definer set search_path = public stable as $$
  select p.id,
    (select count(*) from visits v where v.user_id = p.id and to_char(v.visited_on, 'YYYY-MM') = m),
    (select count(*) from visits v where v.user_id = p.id and v.verified and to_char(v.visited_on, 'YYYY-MM') = m),
    coalesce((select sum(o.total) from orders o where o.user_id = p.id and to_char(o.ordered_on, 'YYYY-MM') = m), 0)
  from profiles p where p.role = 'staff'
$$;

insert into storage.buckets(id, name, public) values ('visit-photos', 'visit-photos', true) on conflict do nothing;
create policy "vp read" on storage.objects for select using (bucket_id = 'visit-photos');
create policy "vp upload" on storage.objects for insert to authenticated with check (bucket_id = 'visit-photos');
