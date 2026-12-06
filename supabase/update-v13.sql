-- বাকি আদায়ের তারিখ, বিকাশ/নগদ নম্বর, ক্রয়মূল্য (লাভ-ক্ষতি)। update-v12.sql এর পরে চালান।

-- ১) পণ্যের ক্রয়মূল্য
alter table products add column if not exists cost numeric;

-- ২) কবে বাকি দেবে বলেছে (দোকান অনুযায়ী, একাধিক হতে পারে)
create table if not exists promises(
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  promise_on date not null,
  amount numeric,
  note text,
  done boolean not null default false,
  created_at timestamptz default now());
create index if not exists promises_user_date on promises(user_id, done, promise_on);
alter table promises enable row level security;
drop policy if exists own on promises;
create policy own on promises for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));

-- ৩) নিজের বিকাশ/নগদ নম্বর (পেমেন্ট রিকোয়েস্ট বার্তায় যাবে)
create table if not exists user_settings(
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  bkash text, bkash_type text,
  nagad text, nagad_type text,
  updated_at timestamptz default now());
alter table user_settings enable row level security;
drop policy if exists own on user_settings;
create policy own on user_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ৪) দোকান এক করলে আদায়ের তারিখও যুক্ত হবে (v11-এর ফাংশনের সঙ্গে promises যোগ)
create or replace function merge_shops(p_keep uuid, p_drop uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_keep = p_drop then raise exception 'একই দোকান'; end if;
  if not exists (select 1 from shops where id = p_keep and created_by = auth.uid())
     or not exists (select 1 from shops where id = p_drop and created_by = auth.uid()) then
    raise exception 'শুধু নিজের দোকান এক করা যায়';
  end if;
  update visits set shop_id = p_keep where shop_id = p_drop;
  update orders set shop_id = p_keep where shop_id = p_drop;
  update payments set shop_id = p_keep where shop_id = p_drop;
  update competitors set shop_id = p_keep where shop_id = p_drop;
  update promises set shop_id = p_keep where shop_id = p_drop;
  update shops k set
    owner = coalesce(k.owner, d.owner), phone = coalesce(k.phone, d.phone), address = coalesce(k.address, d.address),
    division = coalesce(k.division, d.division), district = coalesce(k.district, d.district),
    upazila = coalesce(k.upazila, d.upazila), village = coalesce(k.village, d.village), grade = coalesce(k.grade, d.grade),
    area_id = coalesce(k.area_id, d.area_id), lat = coalesce(k.lat, d.lat), lng = coalesce(k.lng, d.lng),
    last_visit = greatest(k.last_visit, d.last_visit), visit_note = coalesce(k.visit_note, d.visit_note)
  from shops d where k.id = p_keep and d.id = p_drop;
  delete from shops where id = p_drop;
end $$;
