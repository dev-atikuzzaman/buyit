-- ===== প্রতিটি ইউজার সম্পূর্ণ স্বাধীন: ডেটা শুধু নিজের =====
-- ⚠️ চালানোর আগে পুরনো অ্যাপের "ইউজার" ট্যাব থেকে ব্যাকআপ (JSON) নামিয়ে রাখুন।
-- update-v10.sql এর পরে চালান।

alter table areas    add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete cascade;
alter table products add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete cascade;
alter table areas drop constraint if exists areas_name_key;

do $$
declare fid uuid; u record;
begin
  select id into fid from profiles where role = 'admin' order by created_at limit 1;
  if fid is null then select id into fid from profiles order by created_at limit 1; end if;
  update areas    set user_id = fid where user_id is null;
  update products set user_id = fid where user_id is null;
  update shops    set created_by = fid where created_by is null;
  create unique index if not exists areas_user_name on areas(user_id, name);
  -- আগের শেয়ার করা এলাকা ও পণ্যের কপি প্রত্যেক অন্য ইউজারকে দেওয়া হয় এবং তাদের দোকান ওই কপিতে যুক্ত হয়
  for u in select id from profiles where id <> fid loop
    insert into areas(name, user_id) select name, u.id from areas where user_id = fid on conflict (user_id, name) do nothing;
    if not exists (select 1 from products where user_id = u.id) then
      insert into products(name, brand, category, price, unit, note, image_url, stock, user_id)
        select name, brand, category, price, unit, note, image_url, stock, u.id from products where user_id = fid;
    end if;
    update shops s set area_id = na.id from areas oa, areas na
      where s.created_by = u.id and s.area_id = oa.id and oa.user_id = fid and na.user_id = u.id and na.name = oa.name;
  end loop;
end $$;

-- আগের সব নিয়ম (অ্যাডমিন/স্টাফ/শেয়ার) মুছে শুধু "নিজের ডেটা" নিয়ম
do $$
declare t text; r record;
begin
  foreach t in array array['areas','products','shops','visits','orders','payments','competitors','targets','profiles','activity_log','staff_areas'] loop
    for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', r.policyname, t);
    end loop;
  end loop;
end $$;

create policy own on areas       for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on products    for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on shops       for all to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy own on visits      for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy own on orders      for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy own on payments    for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy own on competitors for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy own on targets     for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_read on profiles for select to authenticated using (id = auth.uid());
create policy own_edit on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy own_read on activity_log for select to authenticated using (user_id = auth.uid());

-- অন্যদের তথ্য ফাঁস করত এমন ফাংশন বাদ
drop function if exists staff_stats(text);

-- ছবি আপলোড: যেকোনো লগইন ইউজার (নিজের পণ্যের জন্য)
drop policy if exists "img admin upload" on storage.objects;
drop policy if exists "img user upload" on storage.objects;
create policy "img user upload" on storage.objects for insert to authenticated with check (bucket_id = 'product-images');

-- স্টক শুধু অর্ডারদাতার নিজের পণ্যে
create or replace function orders_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  if TG_OP = 'INSERT' then
    for it in select jsonb_array_elements(new.items) loop
      if it ? 'pid' then update products set stock = stock - (it->>'qty')::int where id = (it->>'pid')::uuid and user_id = new.user_id and stock is not null; end if;
    end loop;
  else
    for it in select jsonb_array_elements(old.items) loop
      if it ? 'pid' then update products set stock = stock + (it->>'qty')::int where id = (it->>'pid')::uuid and user_id = old.user_id and stock is not null; end if;
    end loop;
  end if;
  return null;
end $$;

-- দোকান এক করা: শুধু নিজের দুটি দোকান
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
  update shops k set
    owner = coalesce(k.owner, d.owner), phone = coalesce(k.phone, d.phone), address = coalesce(k.address, d.address),
    division = coalesce(k.division, d.division), district = coalesce(k.district, d.district),
    upazila = coalesce(k.upazila, d.upazila), village = coalesce(k.village, d.village), grade = coalesce(k.grade, d.grade),
    area_id = coalesce(k.area_id, d.area_id), lat = coalesce(k.lat, d.lat), lng = coalesce(k.lng, d.lng),
    last_visit = greatest(k.last_visit, d.last_visit), visit_note = coalesce(k.visit_note, d.visit_note)
  from shops d where k.id = p_keep and d.id = p_drop;
  delete from shops where id = p_drop;
end $$;
