-- দোকানের সাইনবোর্ডের ছবি (চেনার জন্য)। update-v13.sql এর পরে চালান।
-- (অ্যাপ লক, ব্যাকআপ রিস্টোর, Excel রিপোর্ট, অফলাইন ছবি, ক্যালেন্ডার, বাংলা সংখ্যা — এগুলোর জন্য আলাদা কোনো SQL লাগে না, শুধু অ্যাপ আপডেট করলেই হবে)

alter table shops add column if not exists signboard_url text;

insert into storage.buckets(id, name, public) values ('shop-photos', 'shop-photos', true) on conflict do nothing;
drop policy if exists "sp read" on storage.objects;
drop policy if exists "sp upload" on storage.objects;
create policy "sp read" on storage.objects for select using (bucket_id = 'shop-photos');
create policy "sp upload" on storage.objects for insert to authenticated with check (bucket_id = 'shop-photos');

-- দোকান এক করলে সাইনবোর্ডের ছবিও রাখা হবে (v13-এর merge_shops ফাংশনে signboard_url যোগ)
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
    signboard_url = coalesce(k.signboard_url, d.signboard_url),
    last_visit = greatest(k.last_visit, d.last_visit), visit_note = coalesce(k.visit_note, d.visit_note)
  from shops d where k.id = p_keep and d.id = p_drop;
  delete from shops where id = p_drop;
end $$;
