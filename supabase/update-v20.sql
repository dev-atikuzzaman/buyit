-- ===== টিম মোডে ফেরত: অ্যাডমিন সবার দেখবে, স্টাফ নিজের/বরাদ্দকৃত এলাকার দেখবে =====
-- ⚠️ জরুরি পটভূমি: update-v11.sql প্রতিটা ইউজারকে সম্পূর্ণ আলাদা/স্বাধীন করে দিয়েছিল
-- (কেউ কারো ডেটা দেখতে পেত না, admin/staff ধারণাটাই মুছে গিয়েছিল)। এই ফাইলটা সেটা
-- আংশিকভাবে ফিরিয়ে আনছে — এক ব্যবসার মালিক (admin) + তার প্রতিনিধিরা (staff) এখন
-- আবার একসাথে একই দোকান/পণ্য/এলাকা শেয়ার করবে, staff_areas দিয়ে এলাকাভিত্তিক ভাগ হবে।
-- (যদি একাধিক সম্পূর্ণ আলাদা ব্যবসা এই একই Supabase প্রজেক্টে সাইন-আপ করে থাকে, তারা
-- এখন থেকে একে অপরের দোকান/অর্ডার দেখতে পাবে — আলাদা ব্যবসার জন্য আলাদা Supabase
-- প্রজেক্ট ব্যবহার করাই নিরাপদ, যেমনটা হোয়াইট-লেবেল অংশে আগেই বলা হয়েছিল)।
-- update-v19.sql এর পরে চালান।

-- ১) প্রোফাইল: সবাই সবাইকে দেখবে (নাম দেখানোর জন্য), শুধু অ্যাডমিন রোল/প্রোফাইল বদলাতে পারবে
drop policy if exists own_read on profiles;
drop policy if exists own_edit on profiles;
create policy "profiles read" on profiles for select to authenticated using (true);
create policy "profiles admin edit" on profiles for update to authenticated using (is_admin());

-- ২) এলাকা ও পণ্য: আবার শেয়ার্ড ক্যাটালগ, শুধু অ্যাডমিন যোগ/এডিট/মুছতে পারবে
drop policy if exists own on areas;
drop policy if exists own on products;
create policy "areas read" on areas for select to authenticated using (true);
create policy "areas admin" on areas for all to authenticated using (is_admin()) with check (is_admin());
create policy "products read" on products for select to authenticated using (true);
create policy "products admin" on products for all to authenticated using (is_admin()) with check (is_admin());

-- ৩) দোকান: অ্যাডমিন সব দেখবে; staff নিজের যোগ করা + বরাদ্দকৃত এলাকার দোকান দেখবে
--    (staff_areas-এ কোনো এলাকা বরাদ্দ না থাকলে আপাতত সবই দেখবে, যাতে নতুন স্টাফ "শূন্য" স্ক্রিন না পায়)
drop policy if exists own on shops;
create policy "shops read" on shops for select to authenticated using (
  is_admin() or created_by = auth.uid()
  or not exists (select 1 from staff_areas where user_id = auth.uid())
  or area_id in (select area_id from staff_areas where user_id = auth.uid()));
create policy "shops add" on shops for insert to authenticated with check (created_by = auth.uid());
create policy "shops edit" on shops for update to authenticated using (created_by = auth.uid() or is_admin());
create policy "shops del" on shops for delete to authenticated using (created_by = auth.uid() or is_admin());

-- ৪) ভিজিট/প্রতিযোগী তথ্য: যে দোকান দেখা যায়, তার ভিজিট/প্রতিযোগীর তথ্যও দেখা যাবে (এলাকা অনুযায়ী এমনিতেই ভাগ হয়ে যায়)
drop policy if exists own on visits;
create policy "visits read" on visits for select to authenticated using (exists (select 1 from shops s where s.id = visits.shop_id));
create policy "visits add" on visits for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy "visits del" on visits for delete to authenticated using (user_id = auth.uid() or is_admin());

drop policy if exists own on competitors;
create policy "comp read" on competitors for select to authenticated using (exists (select 1 from shops s where s.id = competitors.shop_id));
create policy "comp add" on competitors for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy "comp del" on competitors for delete to authenticated using (user_id = auth.uid() or is_admin());

drop policy if exists own on promises;
create policy "promises read" on promises for select to authenticated using (exists (select 1 from shops s where s.id = promises.shop_id));
create policy "promises add" on promises for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy "promises edit" on promises for update to authenticated using (user_id = auth.uid() or is_admin());
create policy "promises del" on promises for delete to authenticated using (user_id = auth.uid() or is_admin());

-- ৫) অর্ডার ও পেমেন্ট: নিজেরটা সবসময় দেখবে; এর বাইরে দোকান যদি (এলাকা অনুযায়ী) দেখা যায় তাহলে সেই দোকানের অর্ডার/পেমেন্টও দেখা যাবে
drop policy if exists own on orders;
create policy "orders read" on orders for select to authenticated using (
  is_admin() or user_id = auth.uid()
  or exists (select 1 from shops s where s.id = orders.shop_id));
create policy "orders add" on orders for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy "orders del" on orders for delete to authenticated using (user_id = auth.uid() or is_admin());

drop policy if exists own on payments;
create policy "pay read" on payments for select to authenticated using (
  is_admin() or user_id = auth.uid()
  or exists (select 1 from shops s where s.id = payments.shop_id));
create policy "pay add" on payments for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from shops s where s.id = shop_id));
create policy "pay del" on payments for delete to authenticated using (user_id = auth.uid() or is_admin());

-- ৬) টার্গেট: পড়া শুধু নিজের + অ্যাডমিন (কমিশনের হার/বোনাস যাতে অন্য কেউ না দেখে);
--    লেখা এখন থেকে শুধু অ্যাডমিন করবে (টার্গেট ও কমিশনের হার মালিক/ম্যানেজার ঠিক করবেন, প্রতিনিধি নিজে না)
drop policy if exists own on targets;
create policy "targets read" on targets for select to authenticated using (user_id = auth.uid() or is_admin());
create policy "targets admin" on targets for all to authenticated using (is_admin()) with check (is_admin());

-- ৭) খরচ: পড়া শুধু নিজের + অ্যাডমিন (লেখা আগের মতোই — প্রতিনিধি নিজের খরচ যোগ/মুছতে পারবে)
drop policy if exists "expenses read" on expenses;
create policy "expenses read" on expenses for select to authenticated using (user_id = auth.uid() or is_admin());

-- ৮) staff_areas: v11 এই টেবিলের সব পলিসি মুছে দিয়েছিল কিন্তু নতুন কিছু বানায়নি, ফলে এটা এখন কারো জন্যই খোলে না — ঠিক করে দেওয়া হলো
drop policy if exists "sa read" on staff_areas;
drop policy if exists "sa admin" on staff_areas;
create policy "sa read" on staff_areas for select to authenticated using (user_id = auth.uid() or is_admin());
create policy "sa admin" on staff_areas for all to authenticated using (is_admin()) with check (is_admin());

-- ৯) স্টক আপডেট এখন থেকে সবার অর্ডারেই হবে (পণ্য এখন শেয়ার্ড, কোনো user_id ফিল্টার নেই)
create or replace function orders_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  if TG_OP = 'INSERT' then
    for it in select jsonb_array_elements(new.items) loop
      if it ? 'pid' then update products set stock = stock - (it->>'qty')::int where id = (it->>'pid')::uuid and stock is not null; end if;
    end loop;
  else
    for it in select jsonb_array_elements(old.items) loop
      if it ? 'pid' then update products set stock = stock + (it->>'qty')::int where id = (it->>'pid')::uuid and stock is not null; end if;
    end loop;
  end if;
  return null;
end $$;

-- ১০) দোকান এক করা: অ্যাডমিন যেকোনো দুটি দোকান এক করতে পারবে, বাকিরা শুধু নিজের
create or replace function merge_shops(p_keep uuid, p_drop uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_keep = p_drop then raise exception 'একই দোকান'; end if;
  if not is_admin() and (
     not exists (select 1 from shops where id = p_keep and created_by = auth.uid())
     or not exists (select 1 from shops where id = p_drop and created_by = auth.uid())) then
    raise exception 'নিজের দোকান অথবা অ্যাডমিন হিসেবেই শুধু দোকান এক করা যায়';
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
    signboard_url = coalesce(k.signboard_url, d.signboard_url),
    last_visit = greatest(k.last_visit, d.last_visit), visit_note = coalesce(k.visit_note, d.visit_note)
  from shops d where k.id = p_keep and d.id = p_drop;
  delete from shops where id = p_drop;
end $$;

-- ১১) অ্যাক্টিভিটি লগ: আগের মতোই শুধু অ্যাডমিন দেখবে (পুরো টিমের লগ)
drop policy if exists own_read on activity_log;
create policy "log admin read" on activity_log for select to authenticated using (is_admin());

-- মনে রাখবেন: যদি আগে একাধিক আলাদা লগইন (একাধিক real user) দিয়ে এই অ্যাপ ব্যবহার করে
-- থাকেন (update-v11.sql চালু থাকা অবস্থায়), update-v11.sql প্রতিটা নতুন ইউজারের জন্য
-- এলাকা/পণ্যের আলাদা কপি তৈরি করেছিল। এখন শেয়ার্ড ভিউতে ফেরার পর সেই কপিগুলো ডুপ্লিকেট
-- এলাকা/পণ্য হিসেবে দেখা যেতে পারে। শুধু একজন ইউজার দিয়ে এতদিন ব্যবহার করে থাকলে এই
-- সমস্যা হবে না। ডুপ্লিকেট দেখা গেলে জানাবেন, আলাদা করে একটা ক্লিনআপ স্ক্রিপ্ট লিখে দেব।
